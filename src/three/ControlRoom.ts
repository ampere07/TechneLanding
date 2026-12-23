import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PANEL, type SystemScreen } from '../content/system';
import { getTheme, subscribeTheme } from '../theme';
import { createScreen, MONO, type LiveScreen } from './systemScreens';

/**
 * ControlRoom draws a network operations room: a video wall of four TVs, a curved desk with five monitors and a
 * tablet. Each screen belongs to one tool Techne deploys. Choosing a screen moves the camera in front of it.
 *
 * The room never animates by itself, apart from the data on the screens and the screenshots on the monitors that have
 * several, which move on every few seconds. It renders once, again when the pointer moves over a screen, and for the
 * short camera move when a screen is chosen. Nothing loops, sways or glows.
 */

// Model units are meters. The desk is an arc around a point in front of it, where the operators sit.
const R = 3.6;
const DESK_TOP = 0.74;
/** Wide enough for five monitors 0.22 radians apart, with the same margin at each end as four had. */
const DESK_HALF_ARC = 0.69;
const WALL_Z = -4.6;
const BACK_Z = -4.9;
const WALL_Y = 2.2;
/** One TV on the video wall: wide, about 2.5 to 1 (its picture is 1097 by 432 in `systemScreens.ts`). */
const TV = { w: 3, h: 1.18125, gap: 0.05 };
/** The width of the video wall's panel, and of the clock bar over it. */
const WALL_W = 2 * TV.w + TV.gap + 0.2;
/** The ceiling is high enough for the clocks above the video wall (its top edge is `CLOCKS_Y + 0.28`). */
const ROOM = { halfWidth: 4.6, front: 12, height: 4.3 };
/** The row of clocks above the video wall: the operators' own time first, then where their carriers and customers are. */
const CLOCKS = [
  { city: 'Manila', zone: 'Asia/Manila' },
  { city: 'Tokyo', zone: 'Asia/Tokyo' },
  { city: 'UTC', zone: 'UTC' },
  { city: 'Los Angeles', zone: 'America/Los_Angeles' },
];
const CLOCKS_Y = 3.795;
/** The same green as the page's heading text, so the first clock reads as part of it. */
const SIGNAL = '#46d39a';
/** The space kept between the heading's last line and the top of the clocks, in CSS pixels. */
const HEADING_GAP = 16;

const BEZEL = '#0b0c0d';
const HOVER = new THREE.MeshBasicMaterial({ color: '#63b4b5' });
/** The zoom to a screen and back out. With reduced motion it is shorter but still plays: the visitor asked for it. */
const MOVE_MS = 900;
const REDUCED_MOVE_MS = 450;
/**
 * How often the data on the screens moves on: faster for the one screen in view, slower across the whole room where
 * every screen has to be drawn again. With reduced motion it moves in steps of two seconds.
 */
const DATA_MS = 80;
const REDUCED_DATA_MS = 500;
/**
 * The most monitors repainted on one step. Each costs a few milliseconds of the main thread to send to the graphics
 * chip, whatever its size, and the pictures that move fastest take turns, so no step is long enough to drop a frame.
 */
const PER_STEP = 2;
const PER_STEP_REDUCED = 6;
/** The longest the walk waits for the first screenshots, so a slow connection never holds up the room. */
const PICTURES_WAIT_MS = 2500;
/** How long a monitor with several screenshots stays on one, and how long the old one takes to fade out over the next. */
const SLIDE_MS = 6000;
const SLIDE_FADE_MS = 400;
/** If frames take longer than this on average the device is struggling: the room drops to a lower quality for good. */
const SLOW_FRAME_MS = 40;
/** The walk in through the door when the page opens. Reduced motion gets a short one with no bobbing. */
const INTRO_MS = 4200;
const REDUCED_INTRO_MS = 1400;
/** The lights going out or coming on, and the pictures on the monitors changing with them. */
const THEME_MS = 900;
const REDUCED_THEME_MS = 250;
/**
 * The monitors are drawn with few pixels while the whole room is in view, where each is a small part of the picture,
 * and with many once one is chosen. Sending a monitor's picture to the graphics chip is the costliest thing the room does.
 */
const DETAIL_SCALE = 1.3;
const LAMP_ON = new THREE.Color('#fbfcfd');
const LAMP_OFF = new THREE.Color('#222528');
const DAY = new THREE.Color('#2a2d30');
const NIGHT = new THREE.Color('#050607');
/** How blurred the room gets, in CSS pixels, once a screen is chosen. The copy is drawn this much larger so the blur has pixels to read at the edges. */
const BLUR = 9;
const BLUR_MARGIN = 24;

/** A point on the desk, at distance r from the operators' seat and angle theta from straight ahead. */
const polar = (r: number, theta: number) => new THREE.Vector3(r * Math.sin(theta), 0, R - r * Math.cos(theta));

interface Pose {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  /** How far the picture is shifted left, as a share of the width, to leave room for a panel beside the screen. */
  shift: number;
  /** How far it is shifted up, as a share of the height, to leave room for a panel below the screen. */
  shiftY: number;
}

/** Where a chosen screen sits on the stage, in CSS pixels from the stage's top left. */
export interface FocusRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** The lowest the top of a panel beside the screen can start and still fit above the stage's bottom edge. */
  fit: number;
}

export interface ControlRoomOptions {
  screens: SystemScreen[];
  onSelect: (id: string | null) => void;
  /** Called with the chosen screen's place once the camera has arrived, and with null while the camera is moving. */
  onFocus: (rect: FocusRect | null) => void;
  onReady: () => void;
  /** Called once the camera has first come to rest, after the walk in or after the first screen is chosen. */
  onArrived: () => void;
  /** Called with the number of the screenshot on show when a screen is chosen, and again each time it is stepped. */
  onSlide: (index: number) => void;
  /** How tall the explanation panel is, in CSS pixels, or 0 if it is not on the page. Used to center the screen and the panel together. */
  panelHeight: () => number;
  /** How far down the stage the heading text reaches, in CSS pixels. The room is framed to start below it. */
  topInset: () => number;
}

/** A screen's moving picture and the texture it is uploaded to. */
interface LiveEntry {
  id: string;
  screen: LiveScreen;
  texture: THREE.CanvasTexture;
  overview: number;
  scale: number;
}

/** Removes a monitor's old picture, a plane laid over it by `snapshot`, and frees what it used. */
const dropOverlay = (mesh: THREE.Mesh) => {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  const material = mesh.material as THREE.MeshBasicMaterial;
  material.map?.dispose();
  material.dispose();
};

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
  private shiftY = 0;
  private selected: string | null = null;
  private hovered: string | null = null;
  private frameRequest = 0;
  private move: { start: number; ms: number; from: Pose; to: Pose; walk?: boolean } | null = null;
  private dark = getTheme() === 'dark';
  /** How dark the room is right now, from 0 (day) to 1 (night). It follows `dark` over `THEME_MS`. */
  private mix = this.dark ? 1 : 0;
  /** While the room changes theme: the old pictures of the monitors, fading out on top of the new ones. */
  private themeFade: { start: number; ms: number; from: number; to: number; waiting: number[]; overlays: { mesh: THREE.Mesh; start: number }[] } | null = null;
  private readonly unsubscribeTheme: () => void;
  private lampMaterial!: THREE.MeshBasicMaterial;
  private hemisphere!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  /** The light the screens throw on the room. Off in daylight, and the only light left once the ceiling lights go out. */
  private spill!: THREE.PointLight;
  private wallGlow!: THREE.PointLight;
  private readonly live: LiveEntry[] = [];
  /** When each monitor with several screenshots moves to its next, in `performance.now()` time. Each has its own, so no two change in the same frame. */
  private readonly slideDue = new Map<string, number>();
  /** False while the timers are stopped. They are set again, spread out, the next frame after they stop being held. */
  private slidesRunning = false;
  /** The old pictures of monitors that have just changed screenshot, fading out over the new ones. */
  private slideFades: { mesh: THREE.Mesh; start: number }[] = [];
  /** False while the room is scrolled out of sight. */
  private inView = true;
  private readonly visibility: IntersectionObserver;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** Something besides the data changed (a hover, a resize), so the next frame has to be drawn. */
  private dirty = false;
  /** The blurred copy of the room is out of date and has to be drawn again. */
  private blurStale = false;
  private lastData = 0;
  /** False until every material is compiled and the walk begins. */
  private started = false;
  private disposed = false;
  /** The margin around the blurred copy, in device pixels. */
  private blurEdge = 0;
  /** Where the next step starts looking for a monitor to repaint, so every monitor gets its turn. */
  private cursor = 0;
  private lastFrame = 0;
  private frames = 0;
  /** The average time between frames, in milliseconds. */
  private frameMs = 16;
  private slow = false;
  private clockCanvas!: HTMLCanvasElement;
  private clockTexture!: THREE.CanvasTexture;
  private clockFormats: Intl.DateTimeFormat[] = [];
  /** The second the clocks last showed, so they are only painted when it changes. */
  private clockSecond = -1;

  private readonly host: HTMLElement;
  private readonly options: ControlRoomOptions;

  constructor(host: HTMLElement, options: ControlRoomOptions) {
    this.host = host;
    this.options = options;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    // Past 1.5 the extra sharpness is hard to see and the cost, with antialiasing, is not.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Nothing that casts a shadow ever moves, so the shadows are drawn once and not on every frame.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    Object.assign(this.blurLayer.style, { position: 'absolute', visibility: 'hidden', pointerEvents: 'none' });
    host.appendChild(this.blurLayer);
    Object.assign(this.renderer.domElement.style, { position: 'absolute', left: '0', top: '0' });
    host.appendChild(this.renderer.domElement);

    this.buildRoom();
    this.buildDesk();
    this.buildScreens();
    this.buildClocks();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    pmrem.dispose();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.visibility = new IntersectionObserver(([entry]) => {
      this.inView = entry.isIntersecting;
      this.slidesRunning = false;
    });
    this.visibility.observe(host);
    document.addEventListener('visibilitychange', this.onVisibility);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerleave', this.onLeave);
    canvas.addEventListener('click', this.onClick);

    this.unsubscribeTheme = subscribeTheme(() => this.setDark(getTheme() === 'dark'));
    this.setDark(this.dark, true);

    this.resize();
    // Everything is compiled for the graphics chip before anything is shown. Compiled lazily, as parts of the room
    // came into view during the walk, each new kind of surface would stall a frame or more. The hover frames are
    // never visible at this point, so they are shown for this once, to be compiled with the rest.
    this.halos.forEach((halo) => (halo.visible = true));
    // The screenshots are waited for too, so no monitor is seen changing from its drawn picture to its screenshot.
    const pictures = Promise.race([Promise.all(this.live.map(({ screen }) => screen.ready)), new Promise((done) => setTimeout(done, PICTURES_WAIT_MS))]);
    Promise.all([this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined), pictures])
      .then(() => {
        if (this.disposed) return;
        this.halos.forEach((halo) => (halo.visible = false));
        for (const { screen, texture } of this.live) if (screen.update(performance.now() / 1000)) texture.needsUpdate = true;
        this.started = true;
        // The room opens with a walk in through the door and up to the desk.
        const from = this.introPose();
        this.apply(from);
        this.render();
        const reduced = this.reducedMotion.matches;
        this.move = { start: performance.now(), ms: reduced ? REDUCED_INTRO_MS : INTRO_MS, from, to: this.homePose(), walk: !reduced };
        this.frameRequest = requestAnimationFrame(this.tick);
        options.onReady();
      });
  }

  /**
   * Light or dark, to match the site. In the dark the ceiling lights go out and the sun and sky are gone, so the
   * screens are the only light in the room, and the screens switch to their dark pictures.
   */
  private setDark(dark: boolean, first = false) {
    if (dark === this.dark && !first) return;
    this.endFade();
    this.dark = dark;
    const to = dark ? 1 : 0;
    if (first) {
      this.mix = to;
      this.applyLight(to);
    } else {
      // The lights start to fade now. The monitors change picture one at a time on the frames that follow, the one
      // being looked at first, because changing all ten at once would stall a frame or more.
      const waiting = this.live.map((_, index) => index).filter((index) => this.live[index].screen.dark !== dark);
      waiting.sort((a, b) => Number(this.live[b].id === this.selected) - Number(this.live[a].id === this.selected));
      const ms = this.reducedMotion.matches ? REDUCED_THEME_MS : THEME_MS;
      this.themeFade = { start: performance.now(), ms, from: this.mix, to, waiting, overlays: [] };
    }
    this.dirty = true;
  }

  /** Puts a monitor's old picture on a plane in front of it, which fades away to show the new picture. */
  private swapPicture(index: number, now: number) {
    const { id, screen, texture } = this.live[index];
    const overlay = this.snapshot(id, screen.canvas);
    screen.setDark(this.dark);
    screen.update(now / 1000);
    texture.needsUpdate = true;
    return overlay;
  }

  private snapshot(id: string, canvas: HTMLCanvasElement) {
    const group = this.byId.get(id)!;
    const { w, h } = group.userData as { w: number; h: number };
    // Half the size: it is only seen fading out.
    const copy = document.createElement('canvas');
    copy.width = Math.ceil(canvas.width / 2);
    copy.height = Math.ceil(canvas.height / 2);
    copy.getContext('2d')!.drawImage(canvas, 0, 0, copy.width, copy.height);
    const material = new THREE.MeshBasicMaterial({ map: canvasTexture(copy), transparent: true, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.z = 0.0035;
    mesh.raycast = () => undefined;
    group.add(mesh);
    return mesh;
  }

  /** Sets every light in the room for how dark it is, from 0 (day) to 1 (night). */
  private applyLight(mix: number) {
    const lerp = (day: number, night: number) => day + (night - day) * mix;
    this.lampMaterial.color.copy(LAMP_ON).lerp(LAMP_OFF, mix);
    this.hemisphere.intensity = lerp(0.7, 0.03);
    this.sun.intensity = lerp(1.5, 0);
    this.scene.environmentIntensity = lerp(0.35, 0.02);
    (this.scene.background as THREE.Color).copy(DAY).lerp(NIGHT, mix);
    this.spill.intensity = lerp(3, 6);
    this.wallGlow.intensity = lerp(0, 7);
  }

  /** Ends a theme change: the old pictures are gone and the lights are where they were headed. */
  private endFade() {
    const fade = this.themeFade;
    if (!fade) return;
    this.themeFade = null;
    for (const { mesh } of fade.overlays) dropOverlay(mesh);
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
    const lamp = (this.lampMaterial = new THREE.MeshBasicMaterial({ color: '#fbfcfd' }));
    for (const x of [-2.6, 2.6]) {
      for (const z of [-3, 0, 3]) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), lamp);
        panel.rotation.x = Math.PI / 2;
        panel.position.set(x, ROOM.height - 0.01, z);
        this.scene.add(panel);
      }
    }

    this.hemisphere = new THREE.HemisphereLight('#e6edf2', '#2b2e32', 0.7);
    this.scene.add(this.hemisphere);
    const sun = (this.sun = new THREE.DirectionalLight('#ffffff', 1.5));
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
    this.spill = new THREE.PointLight('#8fc3e6', 3, 4.5);
    this.spill.position.set(0, 1.3, 1.6);
    this.wallGlow = new THREE.PointLight('#9ccfe6', 0, 0);
    this.wallGlow.position.set(0, 1.5, WALL_Z + 1.7);
    this.scene.add(this.spill, this.wallGlow);

    // The front wall, with the door the visitor walks in through, standing open against its right side.
    const doorW = 1.1;
    const doorH = 2.1;
    const wallZ = ROOM.front + 0.06;
    const side = (length: number, x: number) => this.box(length, ROOM.height, 0.12, wallMaterial(length), [x, ROOM.height / 2, wallZ], false);
    const sideLength = ROOM.halfWidth - doorW / 2;
    side(sideLength, -(doorW / 2 + sideLength / 2));
    side(sideLength, doorW / 2 + sideLength / 2);
    this.box(doorW, ROOM.height - doorH, 0.12, wallMaterial(doorW), [0, doorH + (ROOM.height - doorH) / 2, wallZ], false);
    const frame = new THREE.MeshStandardMaterial({ color: '#2d3135', roughness: 0.6 });
    this.box(0.06, doorH, 0.14, frame, [-doorW / 2, doorH / 2, wallZ], false);
    this.box(0.06, doorH, 0.14, frame, [doorW / 2, doorH / 2, wallZ], false);
    this.box(doorW + 0.12, 0.06, 0.14, frame, [0, doorH + 0.03, wallZ], false);
    this.box(0.04, doorH - 0.05, 0.95, new THREE.MeshStandardMaterial({ color: '#7d6347', roughness: 0.55 }), [doorW / 2 - 0.05, (doorH - 0.05) / 2, ROOM.front - 0.5], false);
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
    const screen = createScreen(spec.kind, spec.group, scale, this.dark, spec.images);
    screen.update(performance.now() / 1000);
    const texture = canvasTexture(screen.canvas);
    this.live.push({ id: spec.id, screen, texture, overview: scale, scale });
    const picture = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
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

    // Video wall: four wide TVs, two across and two high, on a dark panel.
    this.box(WALL_W, 2 * TV.h + TV.gap + 0.2, 0.06, new THREE.MeshStandardMaterial({ color: '#0d0e0f', roughness: 0.8 }), [0, WALL_Y, WALL_Z - 0.03]);
    wall.forEach((spec, i) => {
      const group = this.addScreen(spec, TV.w, TV.h, 0.05, 0.012, 0.8);
      group.position.set(((i % 2) - 0.5) * (TV.w + TV.gap), WALL_Y + (0.5 - Math.floor(i / 2)) * (TV.h + TV.gap), WALL_Z);
    });

    // Desk: five monitors in an arc, each facing the operators' seat on its own stand, with a keyboard and mouse in front.
    const mw = 0.72;
    const mh = 0.405;
    const lift = 0.11;
    desk.forEach((spec, i) => {
      const theta = (i - (desk.length - 1) / 2) * 0.22;
      const group = this.addScreen(spec, mw, mh, 0.03, 0.011, 0.65);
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
      const group = this.addScreen(tablet, tw, th, 0.018, 0.014, 0.65);
      group.position.copy(polar(R - 0.6, 0)).setY(DESK_TOP + Math.sin(tilt) * (th / 2) + 0.02);
      group.rotation.x = -tilt;
    }
  }

  /** A black bar over the video wall with a clock in it for each place. It is hardware, so it looks the same in light and dark. */
  private buildClocks() {
    this.box(WALL_W, 0.56, 0.06, new THREE.MeshStandardMaterial({ color: '#0d0e0f', roughness: 0.8 }), [0, CLOCKS_Y, WALL_Z - 0.03]);
    this.clockFormats = CLOCKS.map(({ zone }) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }));
    this.clockCanvas = document.createElement('canvas');
    this.clockCanvas.width = 1540;
    this.clockCanvas.height = 110;
    this.clockTexture = canvasTexture(this.clockCanvas);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(WALL_W - 0.14, 0.44), new THREE.MeshBasicMaterial({ map: this.clockTexture, toneMapped: false }));
    face.position.set(0, CLOCKS_Y, WALL_Z + 0.003);
    this.scene.add(face);
    this.paintClocks(Math.floor(Date.now() / 1000));
  }

  private paintClocks(second: number) {
    this.clockSecond = second;
    const g = this.clockCanvas.getContext('2d')!;
    const { width, height } = this.clockCanvas;
    const cell = width / CLOCKS.length;
    g.fillStyle = '#0b0c0d';
    g.fillRect(0, 0, width, height);
    g.textAlign = 'center';
    CLOCKS.forEach(({ city }, i) => {
      if (i) {
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.fillRect(cell * i - 1, 20, 2, height - 40);
      }
      g.fillStyle = i === 0 ? SIGNAL : '#aeb7be';
      g.font = `500 22px ${MONO}`;
      g.fillText(city.toUpperCase(), cell * (i + 0.5), 36);
      g.fillStyle = i === 0 ? SIGNAL : '#f2f5f7';
      g.font = `600 50px ${MONO}`;
      g.fillText(this.clockFormats[i].format(second * 1000), cell * (i + 0.5), 90);
    });
  }

  /** Paints the clocks again if the second has changed. Returns whether it did. */
  private updateClocks() {
    const second = Math.floor(Date.now() / 1000);
    if (second === this.clockSecond) return false;
    this.paintClocks(second);
    this.clockTexture.needsUpdate = true;
    return true;
  }

  // ------------------------------------------------------------ camera moves

  private homePose(): Pose {
    // A narrow stage needs the camera further back to keep the whole wall and both ends of the desk in view.
    const halfH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * this.camera.aspect;
    const z = Math.max(4.6, WALL_Z + 3.4 / halfH, 1 + 2.4 / halfH);
    const pos = new THREE.Vector3(0, 1.75, z);
    const look = new THREE.Vector3(0, 1.45, -3);
    return { pos, look, shift: 0, shiftY: this.headroom(pos, look) };
  }

  /**
   * How far the picture moves, as a share of the stage's height (up is positive), so that the clocks start just
   * below the heading text over the top of the room. On a tall phone that is up, which brings the room close to the
   * heading and leaves the floor below it for the list.
   */
  private headroom(pos: THREE.Vector3, look: THREE.Vector3) {
    const height = this.host.clientHeight;
    const inset = this.options.topInset();
    if (!inset || !height) return 0;
    const view = this.camera.clone();
    view.clearViewOffset();
    view.position.copy(pos);
    view.lookAt(look);
    view.updateMatrixWorld();
    const top = ((1 - new THREE.Vector3(0, CLOCKS_Y + 0.28, WALL_Z).project(view).y) / 2) * height;
    // Never more than a third of the stage either way, so a very short stage keeps its desk in view and lets the heading overlap.
    const down = Math.min(Math.max(-height / 3, inset + HEADING_GAP - top), height / 3);
    return -down / height;
  }

  /** Just inside the door, where the walk starts. A narrow stage starts further back, so the doorway still fits in the picture. */
  private introPose(): Pose {
    const halfH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * this.camera.aspect;
    const z = ROOM.front + Math.max(0.9, 0.8 / halfH);
    return { pos: new THREE.Vector3(0, 1.68, z), look: new THREE.Vector3(0, 1.45, -3), shift: 0, shiftY: 0 };
  }

  private screenPose(id: string): Pose {
    const group = this.byId.get(id)!;
    const { w, h } = group.userData as { w: number; h: number };
    const center = group.getWorldPosition(new THREE.Vector3());
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(group.getWorldQuaternion(new THREE.Quaternion()));
    const { clientWidth: stageWidth, clientHeight: stageHeight } = this.host;
    const halfV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    const halfH = halfV * this.camera.aspect;
    const pose = (distance: number, shift: number, shiftY: number): Pose => ({
      pos: center.clone().addScaledVector(normal, distance),
      look: center,
      shift,
      shiftY,
    });
    if (window.matchMedia('(min-width: 1024px)').matches) {
      // On a wide stage the explanation stands to the right of the screen. The screen, the gap and the panel are
      // framed as one group, centered on the stage, so the screen is shifted left by half of what the panel takes.
      const reserve = PANEL.width + PANEL.gap;
      const fill = Math.min(0.5, (stageWidth - 32 - reserve) / stageWidth);
      return pose(Math.max(h / (2 * halfV * 0.72), w / (2 * halfH * fill)), reserve / (2 * stageWidth), 0);
    }
    // On a narrow stage the explanation stands below the screen. The screen, a gap and the panel are framed as one
    // group, centered on the stage. The screen is as wide as the stage allows, but leaves the panel its room.
    const edge = 16;
    const panel = this.options.panelHeight();
    const gap = panel ? 16 : 0;
    const room = stageHeight - 2 * edge - gap - panel;
    const tallest = panel ? Math.min(Math.max(room, 0.2 * stageHeight), 0.4 * stageHeight) : 0.34 * stageHeight;
    const distance = Math.max((h * stageHeight) / (2 * halfV * tallest), w / (2 * halfH * 0.92));
    const shown = (h / (2 * halfV * distance)) * stageHeight;
    const top = panel ? Math.max(edge, (stageHeight - shown - gap - panel) / 2) : edge;
    return pose(distance, 0, 0.5 - (top + shown / 2) / stageHeight);
  }

  private currentPose(): Pose {
    return { pos: this.camera.position.clone(), look: this.look.clone(), shift: this.shift, shiftY: this.shiftY };
  }

  private apply(pose: Pose) {
    this.camera.position.copy(pose.pos);
    this.look.copy(pose.look);
    this.camera.lookAt(this.look);
    this.shift = pose.shift;
    this.shiftY = pose.shiftY;
    if (pose.shift || pose.shiftY) {
      const { clientWidth: w, clientHeight: h } = this.host;
      this.camera.setViewOffset(w, h, pose.shift * w, pose.shiftY * h, w, h);
    } else {
      this.camera.clearViewOffset();
    }
  }

  /** Tells the page where the chosen screen sits on the stage, so its explanation can stand beside or below it. */
  private emitFocus() {
    if (!this.selected) return this.options.onFocus(null);
    const group = this.byId.get(this.selected)!;
    const { w, h } = group.userData as { w: number; h: number };
    const { clientWidth: width, clientHeight: height } = this.host;
    this.camera.updateMatrixWorld();
    const rect = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity, fit: height - 16 - this.options.panelHeight() };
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
    if (id) this.setDetail(id, true);
    if (id) this.options.onSlide(this.live.find((entry) => entry.id === id)!.screen.slide);
    const to = id ? this.screenPose(id) : this.homePose();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.move = { start: performance.now(), ms: reduced ? REDUCED_MOVE_MS : MOVE_MS, from: this.currentPose(), to };
  }

  /** Shows the chosen screen's next screenshot, or the one before it with -1. Its timer starts over. */
  step(by: number) {
    const entry = this.live.find((item) => item.id === this.selected);
    if (entry?.screen.slides) this.show(entry, by, false);
  }

  /** Shows the screenshot `by` places on a monitor, with the old one fading out over it if `fade`. */
  private show(entry: LiveEntry, by: number, fade: boolean) {
    const now = performance.now();
    if (this.slideDue.has(entry.id)) this.slideDue.set(entry.id, now + SLIDE_MS);
    const old = fade ? this.snapshot(entry.id, entry.screen.canvas) : null;
    entry.screen.setSlide(entry.screen.slide + by);
    if (entry.screen.update(now / 1000)) {
      entry.texture.needsUpdate = true;
      this.dirty = true;
    }
    if (old) this.slideFades.push({ mesh: old, start: now });
    if (entry.id === this.selected) this.options.onSlide(entry.screen.slide);
  }

  /**
   * Moves a monitor with several screenshots on to its next every `SLIDE_MS`, one monitor per frame at most. The timers
   * stop while the camera moves, the theme fades, the tab is hidden, the room is out of sight or motion is reduced,
   * and start again, spread out, when that ends. While a screen is chosen only it moves: the rest are behind the blur.
   * Returns whether a picture changed.
   */
  private advanceSlides(now: number) {
    if (this.move || this.themeFade || document.hidden || !this.inView || this.reducedMotion.matches) return (this.slidesRunning = false);
    if (!this.slidesRunning) {
      this.slidesRunning = true;
      this.slideDue.clear();
      const movers = this.live.filter(({ id, screen }) => screen.slides > 1 && (!this.selected || id === this.selected));
      // The first change comes after a few seconds, and the monitors are spread over one interval.
      movers.forEach(({ id }, k) => this.slideDue.set(id, now + (this.selected ? SLIDE_MS : 3000 + (SLIDE_MS * k) / movers.length)));
      return false;
    }
    let next: string | undefined;
    for (const [id, due] of this.slideDue) if (due <= now && (!next || due < this.slideDue.get(next)!)) next = id;
    if (!next) return false;
    this.show(this.live.find((item) => item.id === next)!, 1, true);
    return true;
  }

  // --------------------------------------------------------------- rendering

  /**
   * Draws the room. While a screen is chosen the room behind it is a blurred copy, drawn once, and each frame only draws
   * that screen on a transparent background, so it stays sharp on top and the rest of the room is not drawn again.
   */
  private render() {
    if (!this.started) return;
    if (!this.blurred || !this.selected) return this.renderer.render(this.scene, this.camera);

    if (this.blurStale) {
      this.blurStale = false;
      this.renderer.render(this.scene, this.camera);
      const source = this.renderer.domElement;
      const layer = this.blurLayer;
      const g = layer.getContext('2d')!;
      // The exact picture in the middle, and its outermost row of pixels stretched across the margin, so the blur
      // has something to read at the edges.
      const { width: W, height: H } = source;
      const e = this.blurEdge;
      g.drawImage(source, e, e);
      g.drawImage(source, 0, 0, W, 1, e, 0, W, e);
      g.drawImage(source, 0, H - 1, W, 1, e, e + H, W, e);
      g.drawImage(source, 0, 0, 1, H, 0, e, e, H);
      g.drawImage(source, W - 1, 0, 1, H, e + W, e, e, H);
      for (const [x, y] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) g.drawImage(source, x, y, 1, 1, x ? e + W : 0, y ? e + H : 0, e, e);
    }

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
    this.blurStale = true;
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

  /** Gives a monitor its full picture, or takes it back to the small one. */
  private setDetail(id: string, on: boolean) {
    const entry = this.live.find((item) => item.id === id)!;
    const scale = on ? DETAIL_SCALE : entry.overview;
    if (entry.scale === scale) return;
    entry.scale = scale;
    entry.screen.setScale(scale);
    // The picture has a new size, and a texture cannot change size, so it is made again.
    entry.texture.dispose();
    entry.screen.update(performance.now() / 1000);
    entry.texture.needsUpdate = true;
  }

  /** Moves the data on every screen that can be seen. Returns whether any picture changed. */
  private updateScreens(now: number) {
    const t = this.reducedMotion.matches ? Math.floor(now / 2000) * 2 : now / 1000;
    let painted = false;
    const limit = this.reducedMotion.matches ? PER_STEP_REDUCED : this.slow ? 1 : PER_STEP;
    let count = 0;
    // Behind the blur the clocks are out of sight, and the second they stopped on is replaced when they come back.
    // Sending their picture costs as much as a monitor's, so it takes one of this step's turns.
    if (!this.blurred && this.updateClocks()) {
      painted = true;
      count++;
    }
    const total = this.live.length;
    for (let n = 0; n < total && count < limit; n++) {
      const index = (this.cursor + n) % total;
      const { id, screen, texture } = this.live[index];
      // Behind the blur nobody can see the others.
      if (this.blurred && id !== this.selected) continue;
      if (screen.update(t)) {
        texture.needsUpdate = true;
        painted = true;
        count++;
        this.cursor = index + 1;
      }
    }
    return painted;
  }

  private dataInterval() {
    if (this.reducedMotion.matches) return REDUCED_DATA_MS;
    return DATA_MS * (this.slow ? 3 : 1);
  }

  /** Watches how long frames take. A device that cannot keep up gets a lower pixel density and slower data, for good. */
  private watchSpeed(now: number) {
    // A frame counts for at most 100ms, so one pause (a hidden tab, a first upload) is not taken for a slow device.
    this.frameMs += (Math.min(now - this.lastFrame, 100) - this.frameMs) * 0.1;
    this.lastFrame = now;
    if (this.slow || ++this.frames < 45 || this.frameMs < SLOW_FRAME_MS) return;
    this.slow = true;
    this.renderer.setPixelRatio(1);
    this.resize();
  }

  /** A tab that comes back after a while would find every timer long due, and change every monitor at once. */
  private readonly onVisibility = () => {
    this.slidesRunning = false;
  };

  /** Runs for as long as the room exists, but only draws when something changed: the camera moved, or the data moved on. */
  private readonly tick = (now: number) => {
    this.frameRequest = requestAnimationFrame(this.tick);
    this.watchSpeed(now);
    let draw = this.dirty;
    this.dirty = false;
    if (this.move) {
      const { start, ms, from, to } = this.move;
      const k = Math.min(1, Math.max(0, (now - start) / ms));
      const walk = this.move.walk;
      const e = walk ? 0.5 - 0.5 * Math.cos(Math.PI * k) : k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
      const pos = from.pos.clone().lerp(to.pos, e);
      if (walk) {
        // Footsteps: the head dips and sways a little with each step, and the walk settles before the end.
        const steps = Math.sin(Math.PI * k) * Math.sin(k * Math.PI * 2 * 10);
        pos.y += 0.03 * steps;
        pos.x += 0.015 * Math.sin(k * Math.PI * 10) * Math.sin(Math.PI * k);
      }
      this.apply({
        pos,
        look: from.look.clone().lerp(to.look, e),
        shift: from.shift + (to.shift - from.shift) * e,
        shiftY: from.shiftY + (to.shiftY - from.shiftY) * e,
      });
      if (k === 1) {
        this.move = null;
        for (const { id } of this.live) this.setDetail(id, id === this.selected);
        this.setBlurred(true);
        this.emitFocus();
        this.options.onArrived();
      }
      draw = true;
    }
    if (this.advanceSlides(now)) draw = true;
    if (this.slideFades.length) {
      this.slideFades = this.slideFades.filter(({ mesh, start }) => {
        const k = Math.min(1, Math.max(0, (now - start) / SLIDE_FADE_MS));
        (mesh.material as THREE.MeshBasicMaterial).opacity = 1 - k * k * (3 - 2 * k);
        if (k < 1) return true;
        dropOverlay(mesh);
        return false;
      });
      draw = true;
    }
    const fade = this.themeFade;
    if (fade) {
      if (fade.waiting.length) fade.overlays.push({ mesh: this.swapPicture(fade.waiting.shift()!, now), start: now });
      const smooth = (k: number) => k * k * (3 - 2 * k);
      this.mix = fade.from + (fade.to - fade.from) * smooth(Math.min(1, (now - fade.start) / fade.ms));
      this.applyLight(this.mix);
      let done = !fade.waiting.length && now - fade.start >= fade.ms;
      for (const { mesh, start } of fade.overlays) {
        const k = Math.min(1, (now - start) / fade.ms);
        (mesh.material as THREE.MeshBasicMaterial).opacity = 1 - smooth(k);
        if (k < 1) done = false;
      }
      // The blurred copy of the room is lit too, so it is drawn again for every step.
      this.blurStale = true;
      draw = true;
      if (done) this.endFade();
    }
    // The data stands still while the camera zooms, so the zoom gets the whole frame. It keeps moving during the walk in.
    if ((!this.move || this.move.walk) && !this.themeFade && now - this.lastData >= this.dataInterval()) {
      this.lastData = now;
      if (this.updateScreens(now)) draw = true;
    }
    if (draw) this.render();
  };

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.blurStale = true;
    const edge = (this.blurEdge = Math.round(BLUR_MARGIN * this.renderer.getPixelRatio()));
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
    const target = this.selected ? this.screenPose(this.selected) : this.homePose();
    if (this.move) {
      // A zoom in progress carries on, aimed at the framing that fits the new shape.
      this.move.to = target;
    } else {
      this.apply(target);
      this.emitFocus();
    }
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
    this.dirty = true;
  };

  private readonly onLeave = () => {
    if (this.hovered === null) return;
    this.hovered = null;
    this.halos.forEach((halo) => (halo.visible = false));
    this.dirty = true;
  };

  private readonly onClick = (event: MouseEvent) => {
    const id = this.pick(event);
    if (id) this.options.onSelect(id);
    else if (this.selected) this.options.onSelect(null);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameRequest);
    this.unsubscribeTheme();
    this.endFade();
    this.resizeObserver.disconnect();
    this.visibility.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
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

// A running scene cannot be swapped for new code, so while developing, saving this file reloads the page.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());
