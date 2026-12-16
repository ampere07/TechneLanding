import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * A row of enclosed server cabinets, built to look like a photograph of the real thing: black powder-coated frames
 * with segmented side panels, a roof with a cable hole, and perforated doors. The cabinets either side stand closed,
 * with their equipment showing through the mesh. The one in the middle swings its door open and its equipment (UPS,
 * storage and compute servers, switches, patch panels, cable managers) slides in one unit at a time. A studio key
 * light casts real shadows, so the row is lit like a photograph.
 */

const U = 0.0473; // one rack unit
const UNITS = 38;
const BASE = 0.1; // floor to the first unit
const FACE_W = 0.5135; // the 19 inch face
const FRONT = 0.42; // the plane the equipment is mounted on
const PLATE = 0.014; // thickness of a front plate
const RAIL_X = 0.254;
const W = 0.66; // cabinet outside size
const D = 1.15;
const H = 2;
const POST = 0.045;
const PX = 96; // texture pixels for one unit of height
const TEX_W = 1024;
const EAR = 38;

const COUNT = 5; // cabinets in the row
const CENTER = 2; // the one that opens
const PITCH = W + 0.006; // distance between cabinets

const RISE = 0.9; // seconds for a cabinet to rise from the ground
const RISE_GAP = 0.13; // gap between one cabinet starting to rise and the next one out along the row
const DOOR_OPEN = (58 * Math.PI) / 180;
const DOOR_AT = 1.1; // seconds before the door starts to open, once the open cabinet is standing
const DOOR_TIME = 0.9; // seconds for the door to swing open
const START = 2.05; // seconds before the first server moves
const GAP = 0.07; // gap between one server starting and the next
const SLIDE = 0.5; // one server travelling
const DISTANCE = 1; // how far in front of its slot a server starts

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

type Kind = 'grille' | 'bays' | 'switch' | 'patch' | 'blank' | 'brush' | 'ups';
/** x, y in texture pixels, a colour, and how fast it blinks (0 is steady). For jacks the last value is unused. */
type Mark = [x: number, y: number, color: string, blink: number];
interface Marks {
  leds: Mark[];
  /** Where a patch cable plugs in. */
  jacks: Mark[];
}

/**
 * Bottom to top: the kind of equipment and how many units tall it is. Each switch has a cable manager below it
 * and each patch panel one above it, so their patch cables run straight into a brush slot.
 */
const STACK: [Kind, number][] = [
  ['ups', 3], ['blank', 1], ['bays', 2], ['bays', 2], ['bays', 2], ['blank', 1],
  ['grille', 1], ['grille', 1], ['grille', 1], ['grille', 1], ['grille', 1], ['grille', 1], ['grille', 1], ['grille', 1],
  ['blank', 1], ['bays', 2], ['bays', 2], ['blank', 1],
  ['brush', 1], ['switch', 1], ['patch', 1], ['brush', 1], ['brush', 1], ['switch', 1], ['patch', 1], ['brush', 1],
  ['grille', 1], ['grille', 1], ['grille', 1],
];

/** How deep the chassis behind each front plate is. */
const DEPTH: Record<Kind, number> = { grille: 0.62, bays: 0.64, switch: 0.4, patch: 0.08, blank: 0, brush: 0, ups: 0.62 };

const CABLES = ['#2b6fd6', '#e8b830', '#3fae5b', '#e2742b', '#eef2f4', '#0e8a8f'];
const GREEN = '#37e07d';
const AMBER = '#ffb23c';
const BLUE = '#4aa8ff';

type Ctx = CanvasRenderingContext2D;
const rounded = (c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, stroke?: string) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 1.5;
    c.stroke();
  }
};

/** The bezel every unit starts from: steel mounting ears, a dark face, a lit top edge and a shadowed bottom edge. */
const frame = (c: Ctx, h: number) => {
  const face = c.createLinearGradient(0, 0, 0, h);
  face.addColorStop(0, '#39434a');
  face.addColorStop(1, '#1d2428');
  c.fillStyle = face;
  c.fillRect(0, 0, TEX_W, h);
  for (const x of [0, TEX_W - EAR]) {
    const ear = c.createLinearGradient(0, 0, 0, h);
    ear.addColorStop(0, '#c9d1d6');
    ear.addColorStop(1, '#8a959d');
    c.fillStyle = ear;
    c.fillRect(x, 0, EAR, h);
    for (let k = 0; k < h / PX; k++) rounded(c, x + EAR / 2 - 5, (k + 0.5) * PX - 10, 10, 20, 5, '#20282e');
  }
  c.fillStyle = '#5b6770';
  c.fillRect(EAR, 0, TEX_W - 2 * EAR, 2);
  c.fillStyle = '#07090b';
  c.fillRect(EAR, h - 3, TEX_W - 2 * EAR, 3);
  c.fillStyle = 'rgba(0,0,0,0.5)';
  c.fillRect(EAR, 0, 5, h);
  c.fillRect(TEX_W - EAR - 5, 0, 5, h);
};

/** Power button, status lights and a USB port, at the right end of a server. */
const controls = (c: Ctx, h: number, m: Marks) => {
  const cy = h / 2;
  const r = Math.min(15, h * 0.17);
  c.beginPath();
  c.arc(940, cy, r, 0, Math.PI * 2);
  c.fillStyle = '#0c1013';
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = '#7a878f';
  c.stroke();
  m.leds.push([940, cy, GREEN, 0]);
  rounded(c, 826, cy - 6, 32, 12, 2, '#050708', '#4a565e');
  for (const [dy, color, blink] of [[-16, BLUE, 0], [0, AMBER, 0], [16, GREEN, 4]] as const) {
    c.beginPath();
    c.arc(886, cy + dy, 5, 0, Math.PI * 2);
    c.fillStyle = '#0a0d0f';
    c.fill();
    m.leds.push([886, cy + dy, color, blink]);
  }
};

const FACES: Record<Kind, (c: Ctx, h: number, m: Marks) => void> = {
  // A 1U compute server: a perforated front with a pull tab on the left.
  grille: (c, h, m) => {
    frame(c, h);
    rounded(c, 70, h / 2 - 11, 46, 22, 4, '#0e8a8f', '#12a5ab');
    const mesh = c.createLinearGradient(0, 0, 0, h);
    mesh.addColorStop(0, '#46515a');
    mesh.addColorStop(1, '#2a3238');
    rounded(c, 132, 6, 666, h - 12, 6, mesh, '#0a0e10');
    c.fillStyle = '#030405';
    for (let j = 0, y = 13; y < h - 9; y += 8.5, j++) {
      for (let x = 140 + (j % 2) * 4.5; x < 790; x += 9) {
        c.beginPath();
        c.arc(x, y, 2.5, 0, Math.PI * 2);
        c.fill();
      }
    }
    controls(c, h, m);
  },
  // A 2U server with twelve drive bays.
  bays: (c, h, m) => {
    frame(c, h);
    const rows = 3;
    const bay = (h - 14 - (rows - 1) * 5) / rows;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < 4; col++) {
        const x = 58 + col * 203;
        const y = 7 + row * (bay + 5);
        const body = c.createLinearGradient(0, y, 0, y + bay);
        body.addColorStop(0, '#3a454c');
        body.addColorStop(1, '#222b30');
        rounded(c, x, y, 198, bay, 3, body, '#566269');
        c.fillStyle = '#080b0c';
        for (let k = 0; k < 4; k++) c.fillRect(x + 36, y + 8 + k * 5, 112, 2);
        rounded(c, x + 7, y + bay / 2 - 10, 15, 20, 3, '#b3bdc3');
        m.leds.push([x + 176, y + bay - 9, GREEN, 5 + ((row * 4 + col) % 5)]);
        m.leds.push([x + 186, y + bay - 9, AMBER, 0]);
      }
    }
    controls(c, h, m);
  },
  // A 48-port switch with four SFP cages. Five ports carry patch cables.
  switch: (c, h, m) => {
    frame(c, h);
    c.fillStyle = '#c3ccd1';
    c.font = '700 15px Archivo, Arial, sans-serif';
    c.fillText('TS-48', 62, 38);
    c.fillStyle = '#7d8991';
    c.font = '600 9px Arial, sans-serif';
    c.fillText('CONSOLE', 62, 52);
    rounded(c, 62, 58, 34, 14, 2, '#05070a', '#4a565e');
    for (let row = 0; row < 2; row++) {
      const y = row ? 54 : 17;
      for (let i = 0; i < 24; i++) {
        const x = 150 + i * 25.6;
        rounded(c, x, y, 21, 16, 2, '#06080a', '#4b575f');
        c.fillStyle = '#c9a54a';
        c.fillRect(x + 3, y + 3, 15, 2);
        const plugged = row === 1 && i >= 19;
        if (plugged) {
          rounded(c, x + 2, y + 5, 17, 10, 2, CABLES[i - 19]);
          m.jacks.push([x + 10.5, y + 10, CABLES[i - 19], 0]);
        }
        m.leds.push([x + 10.5, y + 24, i % 7 === 3 ? AMBER : GREEN, i % 3 === 0 ? 6 + (i % 5) : 0]);
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = 812 + (i % 2) * 78;
      const y = 22 + Math.floor(i / 2) * 32;
      rounded(c, x, y, 70, 24, 2, '#59646b', '#78858e');
      rounded(c, x + 6, y + 5, 58, 14, 1, '#05070a');
      m.leds.push([x + 35, y + 29, GREEN, 0]);
    }
  },
  // A 24-port patch panel with numbered ports and colour-coded labels. Five ports carry patch cables.
  patch: (c, h, m) => {
    frame(c, h);
    for (let i = 0; i < 24; i++) {
      const x = 62 + i * 38;
      c.fillStyle = '#b9c3c9';
      c.font = '600 10px Arial, sans-serif';
      c.fillText(String(i + 1), x + 9, 21);
      rounded(c, x, 30, 30, 30, 3, '#07090b', '#4b575f');
      rounded(c, x + 6, 36, 18, 14, 1, '#14191c');
      c.fillStyle = ['#2b6fd6', '#e8b830', '#3fae5b', '#e2742b'][Math.floor(i / 6)];
      c.fillRect(x + 2, 68, 26, 5);
      if (i >= 19) {
        rounded(c, x + 4, 40, 22, 14, 2, CABLES[i - 19]);
        m.jacks.push([x + 15, 47, CABLES[i - 19], 0]);
      }
    }
  },
  blank: (c, h) => {
    frame(c, h);
    c.strokeStyle = '#0f1417';
    c.lineWidth = 2;
    c.strokeRect(70, 12, TEX_W - 140, h - 24);
  },
  // A cable manager: a slot filled with brush bristles.
  brush: (c, h) => {
    frame(c, h);
    rounded(c, 100, 22, 824, h - 44, 4, '#07090a');
    c.strokeStyle = '#3a444b';
    c.lineWidth = 1.5;
    for (let x = 106; x < 920; x += 3) {
      const wobble = Math.sin(x * 12.9898) * 3;
      c.beginPath();
      c.moveTo(x, 24 + wobble);
      c.lineTo(x, h - 24 - wobble);
      c.stroke();
    }
  },
  // A 3U UPS with vents on the left and a display on the right.
  ups: (c, h, m) => {
    frame(c, h);
    for (let y = 36; y < h - 30; y += 18) rounded(c, 70, y, 470, 6, 3, '#07090a');
    rounded(c, 606, 62, 310, 108, 10, '#031416', '#46545c');
    c.fillStyle = '#38e8d6';
    c.font = '700 30px "IBM Plex Mono", monospace';
    c.fillText('ONLINE', 630, 108);
    c.font = '600 17px "IBM Plex Mono", monospace';
    c.fillText('LOAD 42%   BATT 100%', 630, 146);
    for (let k = 0; k < 4; k++) rounded(c, 626 + k * 72, 196, 52, 26, 5, '#2a3339', '#4d5a62');
    c.fillStyle = '#0e8a8f';
    c.fillRect(70, h - 28, 120, 5);
    m.leds.push([934, 80, GREEN, 0], [934, 100, AMBER, 0], [934, 120, BLUE, 0]);
  },
};

/** The steel side of a chassis, with a group of vent slots at the back. Its left edge is the front of the server. */
const sideCanvas = (u: number) => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = PX * u;
  const ctx = c.getContext('2d')!;
  const steel = ctx.createLinearGradient(0, 0, 0, c.height);
  steel.addColorStop(0, '#aab4bb');
  steel.addColorStop(1, '#7a858d');
  ctx.fillStyle = steel;
  ctx.fillRect(0, 0, 512, c.height);
  for (let k = 0; k < u; k++) {
    ctx.fillStyle = '#3d474e';
    for (let i = 0; i < 9; i++) ctx.fillRect(320 + i * 18, k * PX + 16, 7, PX - 32);
    ctx.beginPath();
    ctx.arc(26, k * PX + 22, 5, 0, Math.PI * 2);
    ctx.arc(26, k * PX + PX - 22, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#566068';
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, 0, 512, 2);
  return c;
};

const railCanvas = () => {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = PX;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1a1f23';
  ctx.fillRect(0, 0, 32, PX);
  for (const f of [0.143, 0.5, 0.857]) {
    ctx.fillStyle = '#3a444c';
    ctx.fillRect(10, f * PX - 6, 12, 12);
    ctx.fillStyle = '#040506';
    ctx.fillRect(11, f * PX - 5, 10, 10);
  }
  return c;
};

/** One repeat of a hexagonal perforation. White is metal and black is a hole, for use as an alpha map. */
const perforationCanvas = () => {
  const w = 128;
  const h = 222;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#000';
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) {
    ctx.beginPath();
    ctx.arc(x, y, 38, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
};

const glowCanvas = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return c;
};

const shadowCanvas = () => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(8,24,36,0.62)');
  g.addColorStop(0.3, 'rgba(8,24,36,0.46)');
  g.addColorStop(0.62, 'rgba(8,24,36,0.14)');
  g.addColorStop(1, 'rgba(11,37,54,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return c;
};

export interface ServerRack {
  group: THREE.Group;
  /** The rack's own lights. They stay in the scene at all times, so showing the rack never changes the light count. */
  lights: THREE.Group;
  /** Fades the rack's lights in and out, from 0 to 1. */
  setLight(level: number): void;
  /** The cabinets along the row: where each stands, and which one is the open one. */
  row: { x: number[]; center: number };
  /** One cabinet on its own, for the IP Transit map. Its base is at the group's origin, and its door opens by `amount`, from 0 to 1. */
  single: { group: THREE.Group; open(amount: number): void };
  /** Advances the animation. Returns true while something is still moving. */
  update(elapsed: number, on: boolean, reduced: boolean): boolean;
  dispose(): void;
}

interface Led {
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
  blink: number;
  phase: number;
  unit: number;
}


export function buildServerRack(renderer: THREE.WebGLRenderer): ServerRack {
  const group = new THREE.Group();
  const lights = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  // The studio reflection that gives the metal something to catch. It is set on these materials only.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();

  const texture = (canvas: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    textures.push(t);
    return t;
  };
  const material = (color: THREE.ColorRepresentation, roughness: number, metalness: number, map?: THREE.Texture, bump?: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, map, bumpMap: bump, bumpScale: 1.5, envMap: envTarget.texture, envMapIntensity: 0.9 });
  /** Semi-gloss powder coat: a rough base with a thin clear layer on top, which is what gives painted metal its soft sheen. */
  const paint = (color: THREE.ColorRepresentation, roughness: number) =>
    new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0.1, clearcoat: 0.25, clearcoatRoughness: 0.4, envMap: envTarget.texture, envMapIntensity: 0.7 });
  const solid = <T extends THREE.Mesh>(mesh: T) => {
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  /** Where the next piece of metalwork goes: the cabinet being built. */
  const into = { parent: group as THREE.Object3D };
  const box = (w: number, h: number, d: number, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D = into.parent) => {
    const mesh = solid(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  /** A box with softly rounded edges, so every edge of the metalwork catches a highlight. */
  const rbox = (w: number, h: number, d: number, radius: number, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, parent: THREE.Object3D = into.parent) => {
    const r = Math.min(radius, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    const mesh = solid(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const cylinder = (radius: number, height: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = into.parent) => {
    const mesh = solid(new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 20), mat));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  const coat = paint('#121416', 0.55);
  const coatDark = paint('#0b0c0e', 0.6);
  const steel = material('#9aa5ac', 0.4, 0.7);
  const silver = material('#c4ccd2', 0.28, 0.9);
  const dark = material('#262d32', 0.5, 0.5);

  // The cabinet shell: posts, base and top bars, levelling feet, a floor and back wall, side panels, and a roof.
  const px = W / 2 - POST / 2;
  const pz = D / 2 - POST / 2;
  const postHeight = H - 0.1;
  const segment = (H - 0.15 - 3 * 0.004) / 4;
  const outline = new THREE.Shape();
  outline.moveTo(-(W - 0.004) / 2, -(D - 0.004) / 2);
  outline.lineTo((W - 0.004) / 2, -(D - 0.004) / 2);
  outline.lineTo((W - 0.004) / 2, (D - 0.004) / 2);
  outline.lineTo(-(W - 0.004) / 2, (D - 0.004) / 2);
  outline.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0.28, 0.052, 0, Math.PI * 2, true);
  outline.holes.push(hole);
  const roofGeometry = new THREE.ExtrudeGeometry(outline, { depth: 0.014, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 32 });
  roofGeometry.rotateX(-Math.PI / 2);
  const ringGeometry = new THREE.TorusGeometry(0.052, 0.004, 8, 40);

  /** `sides` are the sides that get a panel. Cabinets in the middle of the row are hidden by their neighbours there. */
  const shell = (cab: THREE.Group, sides: number[]) => {
    into.parent = cab;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        rbox(POST, postHeight, POST, 0.008, coat, sx * px, 0.075 + postHeight / 2, sz * pz);
        cylinder(0.024, 0.05, coatDark, sx * (px - 0.015), 0.025, sz * (pz - 0.015));
        cylinder(0.032, 0.012, silver, sx * (px - 0.015), 0.056, sz * (pz - 0.015));
        cylinder(0.013, 0.012, silver, sx * (W / 2 - 0.03), H - 0.004, sz * (D / 2 - 0.03));
      }
      for (const y of [0.085, H - 0.045]) rbox(POST, 0.03, D - 0.02, 0.006, coat, sx * px, y, 0);
    }
    for (const sz of [-1, 1]) for (const y of [0.085, H - 0.045]) rbox(W - 0.02, 0.03, POST, 0.006, coat, 0, y, sz * pz);
    box(W - 0.1, 0.01, D - 0.1, coatDark, 0, 0.1, 0);
    // The back wall, so nothing shows through behind the equipment.
    box(W - 0.06, H - 0.2, 0.01, coatDark, 0, 1.03, -D / 2 + 0.04);

    // Side panels in four sections, with the thin gaps a real cabinet has, over a backing plate so no light shows through.
    for (const sx of sides) {
      box(0.004, H - 0.14, D - 2 * POST, coatDark, sx * (W / 2 - 0.016), 0.105 + (H - 0.14) / 2 - 0.005, 0);
      for (let k = 0; k < 4; k++) {
        rbox(0.012, segment, D - 2 * POST + 0.02, 0.004, coat, sx * (W / 2 - 0.006), 0.105 + k * (segment + 0.004) + segment / 2, 0);
      }
    }

    // The roof, with a round cable hole and a grommet ring.
    const roof = solid(new THREE.Mesh(roofGeometry, coat));
    roof.position.y = H - 0.03;
    cab.add(roof);
    const ring = solid(new THREE.Mesh(ringGeometry, coatDark));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, H - 0.012, -0.28);
    cab.add(ring);
  };

  // Doors. The metal is perforated with hexagonal holes, so light and shadow pass through it.
  const perforation = new THREE.CanvasTexture(perforationCanvas());
  perforation.wrapS = perforation.wrapT = THREE.RepeatWrapping;
  perforation.anisotropy = anisotropy;
  textures.push(perforation);
  const TILE_W = 0.028;
  const TILE_H = (TILE_W * 222) / 128;
  const perforatedCache = new Map<string, THREE.Material>();
  const perforated = (w: number, h: number) => {
    const key = `${w}x${h}`;
    let mat = perforatedCache.get(key);
    if (!mat) {
      const alpha = perforation.clone();
      alpha.repeat.set(w / TILE_W, h / TILE_H);
      alpha.needsUpdate = true;
      textures.push(alpha);
      mat = new THREE.MeshStandardMaterial({
        color: '#101214', roughness: 0.5, metalness: 0.5, alphaMap: alpha, alphaTest: 0.5, alphaToCoverage: true,
        side: THREE.DoubleSide, envMap: envTarget.texture, envMapIntensity: 0.6,
      });
      perforatedCache.set(key, mat);
    }
    return mat;
  };
  const DOOR_W = W - 0.04;
  const DOOR_H = H - 0.13;
  /** A door whose group origin is on its hinge edge, at its middle height. */
  const door = () => {
    const g = new THREE.Group();
    const bar = 0.04;
    const t = 0.03;
    rbox(DOOR_W, bar, t, 0.006, coat, DOOR_W / 2, DOOR_H / 2 - bar / 2, 0, g);
    rbox(DOOR_W, bar, t, 0.006, coat, DOOR_W / 2, -DOOR_H / 2 + bar / 2, 0, g);
    rbox(bar, DOOR_H, t, 0.006, coat, bar / 2, 0, 0, g);
    rbox(bar, DOOR_H, t, 0.006, coat, DOOR_W - bar / 2, 0, 0, g);
    rbox(DOOR_W - 2 * bar, 0.05, t, 0.006, coat, DOOR_W / 2, 0, 0, g);
    rbox(0.075, 0.03, 0.012, 0.004, silver, DOOR_W * 0.7, 0, t / 2 + 0.005, g);
    rbox(0.045, 0.012, 0.012, 0.003, coatDark, DOOR_W * 0.7, 0, t / 2 + 0.014, g);
    const meshH = DOOR_H / 2 - bar - 0.025;
    for (const s of [1, -1]) {
      const panel = solid(new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W - 2 * bar, meshH), perforated(DOOR_W - 2 * bar, meshH)));
      panel.position.set(DOOR_W / 2, s * (0.025 + meshH / 2), 0);
      g.add(panel);
    }
    return g;
  };
  const doorY = 0.07 + DOOR_H / 2;
  const hang = (cab: THREE.Group) => {
    const d = door();
    d.position.set(-W / 2 + 0.01, doorY, D / 2 + 0.02);
    cab.add(d);
    into.parent = cab;
    for (const y of [0.3, 1.0, 1.7]) cylinder(0.009, 0.06, silver, -W / 2 + 0.008, y, D / 2 + 0.018);
    return d;
  };

  // The equipment faces, drawn once each and shared.
  const faceCache = new Map<string, { canvas: HTMLCanvasElement; map: THREE.Texture; marks: Marks }>();
  const faceFor = (kind: Kind, u: number) => {
    const key = `${kind}:${u}`;
    let face = faceCache.get(key);
    if (!face) {
      const canvas = document.createElement('canvas');
      canvas.width = TEX_W;
      canvas.height = PX * u;
      const marks: Marks = { leds: [], jacks: [] };
      FACES[kind](canvas.getContext('2d')!, canvas.height, marks);
      face = { canvas, map: texture(canvas), marks };
      faceCache.set(key, face);
    }
    return face;
  };

  /** A whole stack of equipment drawn on one picture, for the closed cabinets that stand beside the open one. */
  const stackPicture = (count: number, dim = true) => {
    const scale = 0.5;
    const c = document.createElement('canvas');
    c.width = TEX_W * scale;
    c.height = PX * UNITS * scale;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#0a0c0e';
    ctx.fillRect(0, 0, c.width, c.height);
    let used = 0;
    for (const [kind, u] of STACK) {
      if (used + u > count) break;
      const face = faceFor(kind, u);
      const y = c.height - (used + u) * PX * scale;
      ctx.drawImage(face.canvas, 0, y, c.width, u * PX * scale);
      for (const [mx, my, color] of face.marks.leds) {
        ctx.fillStyle = color;
        ctx.fillRect(mx * scale - 1.5, y + my * scale - 1, 3, 2);
      }
      used += u;
    }
    // Seen through a mesh door from outside, the equipment is dim.
    if (dim) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    return texture(c);
  };
  const pictures = [36, 31, 27].map((count) => stackPicture(count));

  const insidePlane = new THREE.PlaneGeometry(FACE_W, UNITS * U);
  const insideMaterials = pictures.map((picture) => material('#ffffff', 0.5, 0.1, picture));

  // The row: two closed cabinets either side, and the one that opens in the middle. Each rises from the ground in its turn.
  const cabinets: { cab: THREE.Group; delay: number }[] = [];
  let front!: THREE.Group;
  for (let i = 0; i < COUNT; i++) {
    const cab = new THREE.Group();
    cab.position.x = (i - CENTER) * PITCH;
    group.add(cab);
    cabinets.push({ cab, delay: Math.abs(i - CENTER) * RISE_GAP });
    // Each cabinet has the wall on the side that faces the open one.
    const toward = i < CENTER ? 1 : -1;
    const distance = Math.abs(i - CENTER);
    if (distance === 0) {
      shell(cab, []);
      front = hang(cab);
    } else {
      shell(cab, [toward]);
      hang(cab);
      const inside = solid(new THREE.Mesh(insidePlane, insideMaterials[i % insideMaterials.length]));
      inside.castShadow = false;
      inside.position.set(0, BASE + (UNITS * U) / 2, FRONT + PLATE + 0.001);
      cab.add(inside);
    }
  }

  // One more cabinet on its own, for the IP Transit map. Its equipment is a picture, which shows through its door once it opens.
  const alone = new THREE.Group();
  shell(alone, [-1, 1]);
  const aloneDoor = hang(alone);
  const aloneInside = new THREE.Mesh(insidePlane, material('#ffffff', 0.5, 0.1, stackPicture(36, false)));
  aloneInside.position.set(0, BASE + (UNITS * U) / 2, FRONT + PLATE + 0.001);
  alone.add(aloneInside);

  // The open cabinet is fitted out: mounting rails and every piece of equipment.
  const open = cabinets[CENTER].cab;
  into.parent = open;
  const rail = new THREE.CanvasTexture(railCanvas());
  rail.colorSpace = THREE.SRGBColorSpace;
  rail.wrapT = THREE.RepeatWrapping;
  rail.repeat.set(1, UNITS);
  rail.anisotropy = anisotropy;
  textures.push(rail);
  const railFace = material('#ffffff', 0.5, 0.4, rail);
  const rearZ = FRONT - 0.66;
  const railTop = BASE + UNITS * U;
  for (const sx of [-1, 1]) {
    for (const z of [FRONT, rearZ]) box(0.03, UNITS * U, 0.012, [coatDark, coatDark, coatDark, coatDark, railFace, coatDark], sx * RAIL_X, BASE + (UNITS * U) / 2, z);
    for (const y of [BASE - 0.012, railTop + 0.012]) box(0.03, 0.02, FRONT - rearZ + 0.02, coatDark, sx * RAIL_X, y, (FRONT + rearZ) / 2);
  }

  const sideCache = new Map<number, THREE.Material>();
  const units: { group: THREE.Group; rank: number }[] = [];
  const leds: Led[] = [];
  const cableMaterials = new Map<string, THREE.Material>();
  const cable = (color: string) => {
    let mat = cableMaterials.get(color);
    if (!mat) {
      mat = material(color, 0.45, 0.05);
      cableMaterials.set(color, mat);
    }
    return mat;
  };
  const tube = (parent: THREE.Object3D, points: THREE.Vector3[], color: string, radius: number) => {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    parent.add(solid(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, radius, 6, false), cable(color))));
  };

  let cursor = 0;
  STACK.forEach(([kind, u], index) => {
    const height = u * U;
    const centre = BASE + cursor * U + height / 2;
    cursor += u;

    const face = faceFor(kind, u);
    const unit = new THREE.Group();
    unit.position.y = centre;
    open.add(unit);
    units.push({ group: unit, rank: index });

    rbox(FACE_W, height - 0.003, PLATE, 0.0025, [dark, dark, dark, dark, material('#ffffff', 0.4, 0.1, face.map, face.map), dark], 0, 0, FRONT + PLATE / 2, unit);
    if (DEPTH[kind] > 0) {
      let side = sideCache.get(u);
      if (!side) {
        side = material('#ffffff', 0.5, 0.6, texture(sideCanvas(u)));
        sideCache.set(u, side);
      }
      box(0.462, height - 0.007, DEPTH[kind], [side, side, steel, steel, steel, steel], 0, 0, FRONT - DEPTH[kind] / 2, unit);
    }

    const toX = (pxl: number) => (pxl / TEX_W - 0.5) * FACE_W;
    const toY = (pyl: number) => (0.5 - pyl / (PX * u)) * height;
    face.marks.leds.forEach(([pxl, pyl, color, blink]) => {
      leds.push({ x: toX(pxl), y: centre + toY(pyl), z: FRONT + PLATE + 0.0006, color: new THREE.Color(color), blink, phase: Math.random() * 20, unit: index });
    });

    // Patch cables leave the plugged ports and go into the brush slot of the cable manager next to them.
    const dir = kind === 'switch' ? -1 : 1;
    const toBrush = dir * (height / 2 + U / 2);
    face.marks.jacks.forEach(([pxl, pyl, color], k) => {
      const x = toX(pxl);
      const y = toY(pyl);
      const z = FRONT + PLATE;
      tube(unit, [
        new THREE.Vector3(x, y, z),
        new THREE.Vector3(x, y + dir * 0.006, z + 0.022),
        new THREE.Vector3(x + 0.006, (y + toBrush) / 2, z + 0.034 + k * 0.002),
        new THREE.Vector3(x + 0.008, toBrush - dir * 0.004, z + 0.014),
        new THREE.Vector3(x + 0.008, toBrush, z - 0.006),
      ], color, 0.0034);
    });
  });
  const rank = units.length;

  // Every light on the open cabinet is one instance, so a blink is only a colour change.
  const ledMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.0074, 0.0052), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), leds.length);
  ledMesh.frustumCulled = false;
  group.add(ledMesh);
  // A soft halo behind each lit light.
  const glowMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.02, 0.02),
    new THREE.MeshBasicMaterial({ map: texture(glowCanvas()), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    leds.length,
  );
  glowMesh.frustumCulled = false;
  group.add(glowMesh);

  // There is no floor, so a soft shadow darkens the ground under the row, the way a diffuse studio light would.
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(COUNT * PITCH + 1.5, 2.9),
    new THREE.MeshBasicMaterial({ map: texture(shadowCanvas()), transparent: true, depthWrite: false }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(0.02, 0.003, -0.05);
  group.add(contact);

  // A studio rig: a key light from the upper left that casts the shadows, a cooler fill from the right, and a soft sky.
  const key = new THREE.DirectionalLight('#fff4e8', 2.8);
  key.position.set(-1.5, 6, 2.6);
  key.target.position.set(0, 1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.01;
  key.shadow.radius = 4;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 3.4, bottom: -3, near: 0.5, far: 14 });
  const fill = new THREE.DirectionalLight('#cfe0ff', 0.8);
  fill.position.set(4, 1.8, 1.2);
  const sky = new THREE.HemisphereLight('#ffffff', '#7f8a93', 0.5);
  lights.add(key, key.target, fill, sky);
  const rig: [THREE.Light, number][] = [[key, 2.8], [fill, 0.8], [sky, 0.5]];

  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  let time = 0;
  let wasOn = false;
  // Until the entrance starts nothing is standing yet.
  for (const { cab } of cabinets) cab.visible = false;
  for (const unit of units) unit.group.visible = false;

  return {
    group,
    lights,
    row: { x: cabinets.map(({ cab }) => cab.position.x), center: CENTER },
    single: {
      group: alone,
      open(amount) {
        aloneDoor.rotation.y = -DOOR_OPEN * amount;
      },
    },
    setLight(level) {
      rig.forEach(([light, base]) => (light.intensity = base * level));
    },
    update(elapsed, on, reduced) {
      // The page's loading splash covers the scene at first. The racks wait for it to start leaving, so the entrance is seen.
      if (document.documentElement.classList.contains('is-loading')) return false;
      // Entering the view plays the door and the servers in again.
      if (on && !wasOn) time = 0;
      wasOn = on;
      if (!group.visible) return false;
      time += elapsed;
      const t = reduced ? 1e3 : time;
      for (const { cab, delay } of cabinets) {
        const p = clamp01((t - delay) / RISE);
        cab.visible = p > 0;
        cab.scale.y = Math.max(0.001, easeOut(p));
      }
      front.rotation.y = -DOOR_OPEN * easeInOut(clamp01((t - DOOR_AT) / DOOR_TIME));
      units.forEach((unit) => {
        const p = clamp01((t - START - unit.rank * GAP) / SLIDE);
        unit.group.visible = p > 0;
        unit.group.position.z = (1 - easeOut(p)) * DISTANCE;
      });
      leds.forEach((led, i) => {
        const unit = units[led.unit].group;
        if (unit.visible) matrix.makeTranslation(led.x, led.y, led.z + unit.position.z);
        else matrix.makeScale(0, 0, 0);
        ledMesh.setMatrixAt(i, matrix);
        const lit = led.blink === 0 || Math.sin(t * led.blink + led.phase) * Math.sin(t * led.blink * 0.43 + led.phase * 1.7) > -0.15;
        ledMesh.setColorAt(i, color.copy(led.color).multiplyScalar(lit ? 1 : 0.1));
        glowMesh.setMatrixAt(i, matrix);
        glowMesh.setColorAt(i, color.copy(led.color).multiplyScalar(lit ? 0.22 : 0));
      });
      ledMesh.instanceMatrix.needsUpdate = glowMesh.instanceMatrix.needsUpdate = true;
      if (ledMesh.instanceColor && glowMesh.instanceColor) ledMesh.instanceColor.needsUpdate = glowMesh.instanceColor.needsUpdate = true;
      return t < START + rank * GAP + SLIDE + 0.1;
    },
    dispose() {
      textures.forEach((t) => t.dispose());
      envTarget.dispose();
    },
  };
}
