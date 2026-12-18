import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PANEL, type SystemScreen } from '../content/system';
import { paintScreen } from './systemScreens';

/**
 * ControlRoom draws a network operations room: a video wall of six screens, a curved desk with five monitors and a
 * tablet. Each screen belongs to one tool Techne deploys. Choosing a screen moves the camera in front of it.
 *
 * The room never animates by itself. It renders once, again when the pointer moves over a screen, and for the short
 * camera move when a screen is chosen. Nothing loops, sways or glows.
 */

// Model units are meters. The desk is an arc around a point in front of it, where the operators sit.
const R = 3.6;
const DESK_TOP = 0.74;
const DESK_HALF_ARC = 0.58;
const WALL_Z = -4.6;
const BACK_Z = -4.9;
const WALL_Y = 2.2;
const ROOM = { halfWidth: 4.6, front: 12, height: 3.6 };

const BEZEL = '#0b0c0d';
const HOVER = new THREE.MeshBasicMaterial({ color: '#63b4b5' });
const MOVE_MS = 700;
/** How blurred the room gets, in CSS pixels, once a screen is chosen. The copy is drawn this much larger so the blur has pixels to read at the edges. */
const BLUR = 9;
const BLUR_MARGIN = 24;

/** A point on the desk, at distance r from the operators' seat and angle theta from straight ahead. */
const polar = (r: number, theta: number) => new THREE.Vector3(r * Math.sin(theta), 0, R - r * Math.cos(theta));

interface Pose {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  /** How far the picture is shifted left, as a share of the width, to leave room for the explanation panel. */
  shift: number;
}

/** Where a chosen screen sits on the stage, in CSS pixels from the stage's top left. */
export interface FocusRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ControlRoomOptions {
  screens: SystemScreen[];
  onSelect: (id: string | null) => void;
  /** Called with the chosen screen's place once the camera has arrived, and with null when it leaves or when the panel goes below the room. */
  onFocus: (rect: FocusRect | null) => void;
  onReady: () => void;
}

const canvasTexture = (source: HTMLCanvasElement, repeat?: [number, number]) => {
  const texture = new THREE.CanvasTexture(source);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
  }
  return texture;
};

/** Laminate wood grain, drawn once. */
const woodTexture = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#b3743f';
  g.fillRect(0, 0, 512, 512);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    const y = rnd() * 512;
    g.strokeStyle = `rgba(${rnd() > 0.5 ? '96,52,22' : '214,150,92'},${0.06 + rnd() * 0.12})`;
    g.lineWidth = 0.6 + rnd() * 1.8;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(170, y + (rnd() - 0.5) * 14, 340, y + (rnd() - 0.5) * 14, 512, y);
    g.stroke();
  }
  return canvasTexture(c, [0.5, 0.5]);
};

/** Wall panels with a seam every 1.2 meters. */
const wallTexture = (length: number) => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4f5256';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#3a3d41';
  g.fillRect(0, 0, 3, 128);
  return canvasTexture(c, [length / 1.2, 1]);
};

/** Speckled carpet. */
const carpetTexture = (w: number, d: number) => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#464b52';
  g.fillRect(0, 0, 256, 256);
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + rnd() * 0.07})`;
    g.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  return canvasTexture(c, [w / 1.5, d / 1.5]);
};

/** Ceiling tiles with a thin grid. */
const ceilingTexture = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d6d8d9';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#a9adb0';
  g.lineWidth = 3;
  g.strokeRect(0, 0, 128, 128);
  return canvasTexture(c, [ROOM.halfWidth * 2 / 0.6, (ROOM.front - BACK_Z) / 0.6]);
};

export class ControlRoom {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 0.05, 40);
  private readonly raycaster = new THREE.Raycaster();
  private readonly byId = new Map<string, THREE.Group>();
  private readonly halos = new Map<string, THREE.Mesh>();
  private readonly resizeObserver: ResizeObserver;
  /** A blurred copy of the whole room, under the live canvas. Only visible while a screen is chosen. */
  private readonly blurLayer = document.createElement('canvas');
  private blurred = false;
  private readonly look = new THREE.Vector3();
  private shift = 0;
  private selected: string | null = null;
  private hovered: string | null = null;
  private frameRequest = 0;
  private move: { start: number; ms: number; from: Pose; to: Pose } | null = null;

  private readonly host: HTMLElement;
  private readonly options: ControlRoomOptions;

  constructor(host: HTMLElement, options: ControlRoomOptions) {
    this.host = host;
    this.options = options;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    Object.assign(this.blurLayer.style, { position: 'absolute', visibility: 'hidden', pointerEvents: 'none' });
    host.appendChild(this.blurLayer);
    Object.assign(this.renderer.domElement.style, { position: 'absolute', left: '0', top: '0' });
    host.appendChild(this.renderer.domElement);

    this.buildRoom();
    this.buildDesk();
    this.buildScreens();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    pmrem.dispose();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerleave', this.onLeave);
    canvas.addEventListener('click', this.onClick);

    this.resize();
    options.onReady();
  }

  // ---------------------------------------------------------------- the room

  private box(w: number, h: number, d: number, material: THREE.Material, at: [number, number, number], shadows = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(...at);
    mesh.castShadow = mesh.receiveShadow = shadows;
    this.scene.add(mesh);
    return mesh;
  }

  private buildRoom() {
    const depth = ROOM.front - BACK_Z;
    const midZ = (ROOM.front + BACK_Z) / 2;
    const width = ROOM.halfWidth * 2;

    this.scene.background = new THREE.Color('#2a2d30');

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshStandardMaterial({ map: carpetTexture(width, depth), roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, midZ);
    floor.receiveShadow = true;
    this.scene.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), new THREE.MeshStandardMaterial({ map: ceilingTexture(), roughness: 1 }));
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, ROOM.height, midZ);
    this.scene.add(ceiling);

    // Walls neither cast nor receive shadows: a hard shadow edge on a plain wall looks like a flaw.
    const wallMaterial = (length: number) => new THREE.MeshStandardMaterial({ map: wallTexture(length), roughness: 0.95 });
    this.box(width, ROOM.height, 0.1, wallMaterial(width), [0, ROOM.height / 2, BACK_Z - 0.05], false);
    this.box(0.1, ROOM.height, depth, wallMaterial(depth), [-ROOM.halfWidth - 0.05, ROOM.height / 2, midZ], false);
    this.box(0.1, ROOM.height, depth, wallMaterial(depth), [ROOM.halfWidth + 0.05, ROOM.height / 2, midZ], false);

    // Recessed ceiling lights.
    const lamp = new THREE.MeshBasicMaterial({ color: '#fbfcfd' });
    for (const x of [-2.6, 2.6]) {
      for (const z of [-3, 0, 3]) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), lamp);
        panel.rotation.x = Math.PI / 2;
        panel.position.set(x, ROOM.height - 0.01, z);
        this.scene.add(panel);
      }
    }

    this.scene.add(new THREE.HemisphereLight('#e6edf2', '#2b2e32', 0.7));
    const sun = new THREE.DirectionalLight('#ffffff', 1.5);
    sun.position.set(2.5, 3.2, 4);
    sun.target.position.set(0, 0.8, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -7;
    sun.shadow.camera.right = sun.shadow.camera.top = 7;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 14;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun, sun.target);
    // The screens throw a little cool light on the desk.
    const spill = new THREE.PointLight('#8fc3e6', 3, 4.5);
    spill.position.set(0, 1.3, 1.6);
    this.scene.add(spill);
  }

  /** A flat slice of the desk's ring, from radius `inner` to `outer`, standing from `y` up by `depth`. */
  private ring(inner: number, outer: number, y: number, depth: number, materials: THREE.Material | THREE.Material[]) {
    const half = DESK_HALF_ARC;
    const shape = new THREE.Shape();
    // The shape is drawn in x and y, and the mesh is then laid flat, so shape y becomes world -z.
    shape.absarc(0, -R, outer, Math.PI / 2 - half, Math.PI / 2 + half, false);
    shape.absarc(0, -R, inner, Math.PI / 2 + half, Math.PI / 2 - half, true);
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 48 }), materials);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.castShadow = mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  private buildDesk() {
    const top = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.5 });
    const edge = new THREE.MeshStandardMaterial({ color: '#17191b', roughness: 0.6 });
    this.ring(R - 0.95, R + 0.12, DESK_TOP - 0.045, 0.045, [top, edge]);
    // The solid base under the desk, set back from the edge.
    this.ring(R - 0.78, R, 0, DESK_TOP - 0.045, new THREE.MeshStandardMaterial({ color: '#1f2226', roughness: 0.8 }));

    const plastic = new THREE.MeshStandardMaterial({ color: '#17191c', roughness: 0.55 });
    const fabric = new THREE.MeshStandardMaterial({ color: '#2a2d32', roughness: 0.95 });
    const chair = (theta: number) => {
      const g = new THREE.Group();
      const part = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, tilt = 0) => {
        const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.4), material);
        mesh.position.set(x, y, z);
        mesh.rotation.x = tilt;
        mesh.castShadow = mesh.receiveShadow = true;
        g.add(mesh);
      };
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 12), plastic);
      post.position.y = 0.25;
      post.castShadow = true;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 5), plastic);
      base.position.y = 0.06;
      base.castShadow = true;
      g.add(post, base);
      part(0.52, 0.1, 0.5, fabric, 0, 0.5, 0);
      part(0.46, 0.6, 0.09, fabric, 0, 0.9, -0.25, -0.1);
      part(0.05, 0.04, 0.34, plastic, -0.3, 0.68, 0);
      part(0.05, 0.04, 0.34, plastic, 0.3, 0.68, 0);
      g.position.copy(polar(2.05, theta));
      g.rotation.y = Math.PI - theta;
      this.scene.add(g);
    };
    chair(-0.5);
    chair(0.5);
  }

  // ----------------------------------------------------------------- screens

  /** One screen with its bezel, registered so it can be hovered and chosen. */
  private addScreen(spec: SystemScreen, w: number, h: number, depth: number, margin: number, scale: number) {
    const group = new THREE.Group();
    const bezel = new THREE.MeshStandardMaterial({ color: BEZEL, roughness: 0.45, metalness: 0.15 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w + margin * 2, h + margin * 2, depth), bezel);
    body.position.z = -depth / 2;
    body.castShadow = true;
    const picture = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: canvasTexture(paintScreen(spec.kind, spec.group === 'tablet', scale)), toneMapped: false }),
    );
    picture.position.z = 0.002;
    // A teal frame over the bezel, a little wider than it, shown while the pointer is over the screen.
    // The picture sits in front of it, so only the frame shows. It is not part of what can be clicked.
    const edge = w * 0.012 + 0.008;
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(w + (margin + edge) * 2, h + (margin + edge) * 2), HOVER);
    halo.position.z = 0.0005;
    halo.visible = false;
    halo.raycast = () => undefined;
    group.add(body, picture, halo);
    group.userData = { id: spec.id, w, h };
    this.byId.set(spec.id, group);
    this.halos.set(spec.id, halo);
    this.scene.add(group);
    return group;
  }

  private buildScreens() {
    const metal = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.4, metalness: 0.5 });
    const key = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.7 });
    const wall = this.options.screens.filter((s) => s.group === 'wall');
    const desk = this.options.screens.filter((s) => s.group === 'desk');
    const tablet = this.options.screens.find((s) => s.group === 'tablet');

    // Video wall: three across, two high, on a dark panel.
    const pw = 2;
    const ph = 1.125;
    const gap = 0.05;
    this.box(3 * pw + 0.3, 2 * ph + 0.3, 0.06, new THREE.MeshStandardMaterial({ color: '#0d0e0f', roughness: 0.8 }), [0, WALL_Y, WALL_Z - 0.03]);
    wall.forEach((spec, i) => {
      const group = this.addScreen(spec, pw, ph, 0.05, 0.012, 1.3);
      group.position.set(((i % 3) - 1) * (pw + gap), WALL_Y + (0.5 - Math.floor(i / 3)) * (ph + gap), WALL_Z);
    });

    // Desk: five monitors on stands, each facing the operators' seat, with a keyboard and mouse in front.
    const mw = 0.66;
    const mh = 0.375;
    const lift = 0.11;
    desk.forEach((spec, i) => {
      const theta = (i - (desk.length - 1) / 2) * 0.205;
      const group = this.addScreen(spec, mw, mh, 0.03, 0.011, 1);
      group.position.copy(polar(R - 0.05, theta)).setY(DESK_TOP + lift + mh / 2);
      group.rotation.y = -theta;
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.05, lift + mh * 0.4, 0.025), metal);
      neck.position.set(0, -(mh / 2 + lift) / 2 - mh * 0.05 + 0.02, -0.05);
      neck.castShadow = true;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.2), metal);
      foot.position.set(0, -(mh / 2 + lift) + 0.006, -0.03);
      foot.castShadow = true;
      group.add(neck, foot);

      const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.018, 0.15), key);
      keyboard.position.copy(polar(R - 0.5, theta)).setY(DESK_TOP + 0.009);
      keyboard.rotation.y = -theta;
      const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.026, 0.1), key);
      mouse.position.copy(polar(R - 0.5, theta + 0.1)).setY(DESK_TOP + 0.013);
      mouse.rotation.y = -theta;
      keyboard.castShadow = mouse.castShadow = true;
      this.scene.add(keyboard, mouse);
    });

    // The tablet at the center of the desk, leaning back toward the operators.
    if (tablet) {
      const tw = 0.3;
      const th = 0.225;
      const tilt = 1.0;
      const group = this.addScreen(tablet, tw, th, 0.018, 0.014, 1.3);
      group.position.copy(polar(R - 0.6, 0)).setY(DESK_TOP + Math.sin(tilt) * (th / 2) + 0.02);
      group.rotation.x = -tilt;
    }
  }

  // ------------------------------------------------------------ camera moves

  private homePose(): Pose {
    // A narrow stage needs the camera further back to keep the whole wall and both ends of the desk in view.
    const halfH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * this.camera.aspect;
    const z = Math.max(4.6, WALL_Z + 3.4 / halfH, 1 + 2.4 / halfH);
    return { pos: new THREE.Vector3(0, 1.75, z), look: new THREE.Vector3(0, 1.45, -3), shift: 0 };
  }

  private screenPose(id: string): Pose {
    const group = this.byId.get(id)!;
    const { w, h } = group.userData as { w: number; h: number };
    const center = group.getWorldPosition(new THREE.Vector3());
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(group.getWorldQuaternion(new THREE.Quaternion()));
    // On a wide stage the explanation stands to the right of the screen. The screen, the gap and the panel are
    // framed as one group, centered on the stage, so the screen is shifted left by half of what the panel takes.
    const stageWidth = this.host.clientWidth;
    const reserve = window.matchMedia('(min-width: 1024px)').matches ? PANEL.width + PANEL.gap : 0;
    const shift = reserve / (2 * stageWidth);
    const fill = reserve ? Math.min(0.5, (stageWidth - 32 - reserve) / stageWidth) : 0.84;
    const halfV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    const halfH = halfV * this.camera.aspect;
    const distance = Math.max(h / (2 * halfV * 0.72), w / (2 * halfH * fill));
    return { pos: center.clone().addScaledVector(normal, distance), look: center, shift };
  }

  private currentPose(): Pose {
    return { pos: this.camera.position.clone(), look: this.look.clone(), shift: this.shift };
  }

  private apply(pose: Pose) {
    this.camera.position.copy(pose.pos);
    this.look.copy(pose.look);
    this.camera.lookAt(this.look);
    this.shift = pose.shift;
    if (pose.shift) {
      const { clientWidth: w, clientHeight: h } = this.host;
      this.camera.setViewOffset(w, h, pose.shift * w, 0, w, h);
    } else {
      this.camera.clearViewOffset();
    }
  }

  /** Tells the page where the chosen screen sits on the stage, so its explanation can stand beside it. */
  private emitFocus() {
    // A shift of zero means the panel goes below the room, so there is nothing to place.
    if (!this.selected || this.shift === 0) return this.options.onFocus(null);
    const group = this.byId.get(this.selected)!;
    const { w, h } = group.userData as { w: number; h: number };
    const { clientWidth: width, clientHeight: height } = this.host;
    this.camera.updateMatrixWorld();
    const rect = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = group.localToWorld(new THREE.Vector3((sx * w) / 2, (sy * h) / 2, 0)).project(this.camera);
      const x = ((p.x + 1) / 2) * width;
      const y = ((1 - p.y) / 2) * height;
      rect.left = Math.min(rect.left, x);
      rect.right = Math.max(rect.right, x);
      rect.top = Math.min(rect.top, y);
      rect.bottom = Math.max(rect.bottom, y);
    }
    this.options.onFocus(rect);
  }

  /** Moves the camera in front of a screen, or back out to the whole room when `id` is null. */
  select(id: string | null) {
    if (id === this.selected) return;
    this.options.onFocus(null);
    this.setBlurred(false);
    this.selected = id;
    this.halos.forEach((halo, key) => (halo.visible = key === this.hovered && key !== id));
    const to = id ? this.screenPose(id) : this.homePose();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.apply(to);
      this.setBlurred(true);
      this.emitFocus();
      this.render();
      return;
    }
    this.move = { start: performance.now(), ms: MOVE_MS, from: this.currentPose(), to };
    this.request();
  }

  // --------------------------------------------------------------- rendering

  /**
   * Draws the room. While a screen is chosen it draws twice: the whole room, copied under the blur, and then only that
   * screen on a transparent background, so the screen stays sharp on top of a blurred room.
   */
  private render() {
    this.renderer.render(this.scene, this.camera);
    if (!this.blurred || !this.selected) return;

    const source = this.renderer.domElement;
    const layer = this.blurLayer;
    const g = layer.getContext('2d')!;
    // Stretched first to fill the margin, then the exact picture on top of it.
    g.drawImage(source, 0, 0, layer.width, layer.height);
    g.drawImage(source, (layer.width - source.width) / 2, (layer.height - source.height) / 2);

    const keep = this.byId.get(this.selected);
    const hidden = this.scene.children.filter((child) => child !== keep && (child instanceof THREE.Mesh || child instanceof THREE.Group));
    const background = this.scene.background;
    hidden.forEach((child) => (child.visible = false));
    this.scene.background = null;
    this.renderer.render(this.scene, this.camera);
    this.scene.background = background;
    hidden.forEach((child) => (child.visible = true));
  }

  /** Blurs everything but the chosen screen. The blur grows from nothing once the camera has arrived. */
  private setBlurred(on: boolean) {
    this.blurred = on && this.selected !== null;
    const style = this.blurLayer.style;
    style.transition = 'none';
    style.filter = 'none';
    style.visibility = this.blurred ? 'visible' : 'hidden';
    if (!this.blurred) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The first frame is the sharp room, so the blur eases in instead of jumping.
    requestAnimationFrame(() => {
      if (!this.blurred) return;
      style.transition = reduced ? 'none' : 'filter 450ms ease-out';
      style.filter = `blur(${BLUR}px)`;
    });
  }

  private request() {
    if (!this.frameRequest) this.frameRequest = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number) => {
    this.frameRequest = 0;
    if (this.move) {
      const { start, ms, from, to } = this.move;
      const k = Math.min(1, (now - start) / ms);
      const e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      this.apply({
        pos: from.pos.clone().lerp(to.pos, e),
        look: from.look.clone().lerp(to.look, e),
        shift: from.shift + (to.shift - from.shift) * e,
      });
      if (k === 1) {
        this.move = null;
        this.setBlurred(true);
        this.emitFocus();
      }
    }
    this.render();
    if (this.move) this.request();
  };

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    const edge = Math.round(BLUR_MARGIN * this.renderer.getPixelRatio());
    this.blurLayer.width = this.renderer.domElement.width + edge * 2;
    this.blurLayer.height = this.renderer.domElement.height + edge * 2;
    Object.assign(this.blurLayer.style, {
      left: `${-BLUR_MARGIN}px`,
      top: `${-BLUR_MARGIN}px`,
      width: `${w + BLUR_MARGIN * 2}px`,
      height: `${h + BLUR_MARGIN * 2}px`,
    });
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1.5 ? 62 : 50;
    this.camera.updateProjectionMatrix();
    // A resize cancels any camera move in progress, since the right framing depends on the new shape.
    const interrupted = this.move !== null;
    this.move = null;
    this.apply(this.selected ? this.screenPose(this.selected) : this.homePose());
    if (interrupted) this.setBlurred(true);
    this.emitFocus();
    this.render();
  }

  // ------------------------------------------------------------ pointer input

  private pick(event: PointerEvent | MouseEvent): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -(((event.clientY - rect.top) / rect.height) * 2 - 1));
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObjects([...this.byId.values()], true)[0];
    let node: THREE.Object3D | null = hit?.object ?? null;
    while (node && !node.userData.id) node = node.parent;
    return node ? (node.userData.id as string) : null;
  }

  private readonly onMove = (event: PointerEvent) => {
    const id = this.pick(event);
    if (id === this.hovered) return;
    this.hovered = id;
    this.halos.forEach((halo, key) => (halo.visible = key === id && key !== this.selected));
    this.renderer.domElement.style.cursor = id && id !== this.selected ? 'pointer' : 'default';
    if (!this.move) this.request();
  };

  private readonly onLeave = () => {
    if (this.hovered === null) return;
    this.hovered = null;
    this.halos.forEach((halo) => (halo.visible = false));
    if (!this.move) this.request();
  };

  private readonly onClick = (event: MouseEvent) => {
    const id = this.pick(event);
    if (id) this.options.onSelect(id);
    else if (this.selected) this.options.onSelect(null);
  };

  dispose() {
    cancelAnimationFrame(this.frameRequest);
    this.resizeObserver.disconnect();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointermove', this.onMove);
    canvas.removeEventListener('pointerleave', this.onLeave);
    canvas.removeEventListener('click', this.onClick);
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        (material as THREE.MeshStandardMaterial).map?.dispose();
        material.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
    canvas.remove();
    this.blurLayer.remove();
  }
}
