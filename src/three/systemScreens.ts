import { darkShot, type ScreenGroup, type ScreenKind } from '../content/system';
import { hash, wave } from './screenData';

/**
 * Paints the picture on each monitor in the control room. The pictures are illustrations of what each tool shows,
 * and the data in them is simulated: nothing here is a reading from a real network, and the panel beside each
 * screen says so.
 *
 * A screen is two layers. The frame and the labels are painted once, and only the moving parts are painted again,
 * and only as often as that kind of screen changes (`rate`), so a quiet screen costs nothing between changes.
 */

const DARK = {
  bg: '#0d1a24',
  panel: '#142630',
  line: '#223a49',
  text: '#cbd8df',
  muted: '#6f8a9a',
  teal: '#63b4b5',
  blue: '#5b9bd5',
  green: '#5fc58a',
  amber: '#e0a93b',
  red: '#d96459',
};
const LIGHT: typeof DARK = {
  bg: '#f4f8fa',
  panel: '#ffffff',
  line: '#d6e1e8',
  text: '#1c2c37',
  muted: '#6b8191',
  teal: '#2a9a9c',
  blue: '#3a7fc2',
  green: '#2e9c67',
  amber: '#c68510',
  red: '#cd483d',
};
/** The colors in use. Painting is synchronous, so each screen sets its own theme here right before it paints. */
let C = DARK;

const SANS = '"IBM Plex Sans", system-ui, sans-serif';
export const MONO = '"IBM Plex Mono", ui-monospace, Consolas, monospace';

type Ctx = CanvasRenderingContext2D;

// ------------------------------------------------------------------ the data

/** n + 1 points of a drifting line. `p` is where it starts, so a larger p scrolls it left, and `span` is how much of it shows. */
const trace = (seed: number, p: number, n: number, span: number) => Array.from({ length: n + 1 }, (_, i) => wave(seed, p + (i * span) / n));

// ---------------------------------------------------------------- the drawing

/** How much bigger the words are drawn. The wall's TVs are wide, so they are shown smaller on the screen than a monitor is, and need larger words to read the same. */
let T = 1;

const text = (g: Ctx, s: string, x: number, y: number, size: number, color = C.text, font = SANS, align: CanvasTextAlign = 'left') => {
  g.font = `${size * T}px ${font}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
};

const rect = (g: Ctx, x: number, y: number, w: number, h: number, fill: string, r = 3) => {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};

const area = (g: Ctx, x: number, y: number, w: number, h: number, data: number[], color: string, fill = true) => {
  const step = w / (data.length - 1);
  const line = () => {
    g.beginPath();
    data.forEach((v, i) => (i ? g.lineTo(x + i * step, y + h - v * h) : g.moveTo(x, y + h - v * h)));
  };
  line();
  if (fill) {
    g.lineTo(x + w, y + h);
    g.lineTo(x, y + h);
    g.closePath();
    g.globalAlpha = 0.28;
    g.fillStyle = color;
    g.fill();
    g.globalAlpha = 1;
    line();
  }
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.stroke();
};

const gridLines = (g: Ctx, x: number, y: number, w: number, h: number, rows = 4) => {
  g.strokeStyle = C.line;
  g.lineWidth = 1;
  for (let i = 0; i <= rows; i++) {
    g.beginPath();
    g.moveTo(x, y + (h / rows) * i + 0.5);
    g.lineTo(x + w, y + (h / rows) * i + 0.5);
    g.stroke();
  }
};

const frame = (g: Ctx, w: number, h: number, title: string, tool: string) => {
  g.fillStyle = C.bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = C.panel;
  g.fillRect(0, 0, w, 40);
  g.fillStyle = C.line;
  g.fillRect(0, 40, w, 1);
  rect(g, 14, 14, 12, 12, C.teal, 3);
  text(g, title, 36, 21, 17, C.text);
  text(g, tool, w - 16, 21, 14, C.muted, SANS, 'right');
};

// ------------------------------------------------------------ what each shows

interface Kind {
  /** How many times a second the moving part changes. A screen that has not moved on since the last paint is not painted. */
  rate: number;
  /** The parts that never move, painted once. */
  base?: (g: Ctx, w: number, h: number) => void;
  /** The moving parts, painted on top of the base at time t in seconds. */
  live: (g: Ctx, w: number, h: number, t: number) => void;
}

const NODES: [number, number, string][] = [
  [0.5, 0.24, 'core-1'], [0.26, 0.4, 'core-2'], [0.74, 0.4, 'core-3'],
  [0.12, 0.7, 'dist-1'], [0.34, 0.76, 'dist-2'], [0.58, 0.76, 'dist-3'], [0.86, 0.7, 'dist-4'],
  [0.5, 0.52, 'edge-1'],
];
const LINKS: [number, number][] = [[0, 1], [0, 2], [1, 2], [1, 3], [1, 4], [2, 5], [2, 6], [0, 7], [7, 4], [7, 5]];
/** The color of a link half at a given load, like a weathermap. */
const tone = (load: number) => (load < 0.5 ? C.green : load < 0.7 ? C.teal : load < 0.82 ? C.amber : C.red);

const CONFIG: [string, string][] = [
  [' ', 'interface xe-0/0/1'], [' ', '  description uplink to transit'], ['-', '  mtu 1500'], ['+', '  mtu 9000'],
  [' ', '  ip address 192.0.2.1/30'], [' ', '!'], [' ', 'router bgp 64500'], [' ', '  neighbor 192.0.2.2 remote-as 64501'],
  ['-', '  neighbor 192.0.2.2 timers 30 90'], ['+', '  neighbor 192.0.2.2 timers 10 30'], ['+', '  neighbor 192.0.2.2 bfd'], [' ', '!'],
  [' ', 'interface xe-0/0/2'], [' ', '  description peering at the exchange'], ['+', '  ip access-group edge-in in'],
  [' ', '  ip address 198.51.100.1/30'], [' ', '!'], [' ', 'ip prefix-list customers'], ['-', '  permit 203.0.113.0/25'],
  ['+', '  permit 203.0.113.0/24'], [' ', '!'], [' ', 'ntp server 198.51.100.1'], [' ', 'logging host 203.0.113.10'], [' ', '!'],
];

const ALERTS: ['red' | 'amber' | 'green', string, string][] = [
  ['red', 'Interface down', 'Escalated to on-call'], ['amber', 'High utilization', 'Acknowledged'],
  ['amber', 'Anomaly in traffic', 'Open'], ['green', 'Link restored', 'Resolved'],
  ['red', 'BGP session down', 'Escalated to on-call'], ['amber', 'Optical power low', 'Open'],
  ['green', 'Utilization normal', 'Resolved'], ['amber', 'Packet loss on upstream', 'Acknowledged'],
];

const deviceGrid = (w: number, h: number) => ({ cw: (w - 24 - 10 * 5) / 6, ch: (h - 64 - 10 * 5) / 6 });

const KINDS: Record<ScreenKind, Kind> = {
  map: {
    rate: 12,
    live(g, w, h, t) {
      const at = ([x, y]: [number, number, string]) => [x * w, 48 + y * (h - 56)];
      const dots = new Path2D();
      g.lineWidth = 5;
      // Each link has two halves, one per direction, each with its own load and its own packets moving away from its end.
      LINKS.forEach(([a, b], k) => {
        const [ax, ay] = at(NODES[a]);
        const [bx, by] = at(NODES[b]);
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        for (const [sx, sy, seed] of [[ax, ay, 2 * k], [bx, by, 2 * k + 1]]) {
          const load = wave(seed, t * 0.1);
          g.strokeStyle = tone(load);
          g.beginPath();
          g.moveTo(sx, sy);
          g.lineTo(mx, my);
          g.stroke();
          const f = (t * (0.15 + 0.5 * load) + hash(seed, 0)) % 1;
          const x = sx + (mx - sx) * f;
          const y = sy + (my - sy) * f;
          dots.moveTo(x + 3, y);
          dots.arc(x, y, 3, 0, Math.PI * 2);
        }
      });
      g.globalAlpha = 0.85;
      g.fillStyle = C.text;
      g.fill(dots);
      g.globalAlpha = 1;
      for (const node of NODES) {
        const [x, y] = at(node);
        rect(g, x - 38, y - 15, 76, 30, C.panel, 5);
        g.strokeStyle = C.muted;
        g.lineWidth = 1;
        g.beginPath();
        g.roundRect(x - 38, y - 15, 76, 30, 5);
        g.stroke();
        text(g, node[2], x, y + 1, 14, C.text, MONO, 'center');
      }
    },
  },

  traffic: {
    rate: 12,
    base(g, w, h) {
      const cw = (w - 36) / 2;
      const ch = (h - 60) / 2;
      ['xe-0/0/1', 'xe-0/0/2', 'ae0', 'ae1'].forEach((name, i) => {
        const x = 12 + (i % 2) * (cw + 12);
        const y = 52 + Math.floor(i / 2) * (ch + 8);
        rect(g, x, y, cw, ch, C.panel, 4);
        text(g, name, x + 12, y + 16, 14, C.text, MONO);
        gridLines(g, x + 12, y + 32, cw - 24, ch - 46);
      });
    },
    live(g, w, h, t) {
      const cw = (w - 36) / 2;
      const ch = (h - 60) / 2;
      for (let i = 0; i < 4; i++) {
        const px = 12 + (i % 2) * (cw + 12) + 12;
        const py = 52 + Math.floor(i / 2) * (ch + 8) + 32;
        area(g, px, py, cw - 24, ch - 46, trace(11 + i, t * 0.4, 48, 7), C.green);
        area(g, px, py, cw - 24, ch - 46, trace(31 + i, t * 0.4, 48, 7).map((v) => v * 0.6), C.blue);
      }
    },
  },

  flow: {
    rate: 10,
    base(g, w) {
      gridLines(g, 20, 64, w - 40, 150);
      ['Transit A', 'Peer B', 'Content C', 'Exchange D', 'Customer E'].forEach((name, i) => text(g, name, 20, 250 + i * 34, 15, C.muted));
    },
    live(g, w, _h, t) {
      const colors = [C.teal, C.blue, '#8a7fd1', C.amber];
      const step = (w - 40) / 39;
      let base = new Array<number>(40).fill(0);
      colors.forEach((color, i) => {
        const under = base;
        const top = trace(5 + i, t * 0.35, 39, 6).map((v, k) => under[k] + v * 0.22 + 0.06);
        g.beginPath();
        top.forEach((v, k) => (k ? g.lineTo(20 + k * step, 214 - v * 135) : g.moveTo(20, 214 - v * 135)));
        for (let k = 39; k >= 0; k--) g.lineTo(20 + k * step, 214 - under[k] * 135);
        g.closePath();
        g.globalAlpha = 0.85;
        g.fillStyle = color;
        g.fill();
        g.globalAlpha = 1;
        base = top;
      });
      for (let i = 0; i < 5; i++) {
        const share = (1 - i * 0.17) * (0.82 + 0.3 * (wave(60 + i, t * 0.2) - 0.18));
        rect(g, 150, 240 + i * 34, (w - 190) * Math.min(1, share), 20, i === 0 ? C.teal : C.line, 3);
      }
    },
  },

  latency: {
    rate: 10,
    base(g, w, h) {
      ['Upstream A', 'Peer B', 'Content C'].forEach((name, row) => {
        const y = 52 + row * ((h - 60) / 3);
        rect(g, 12, y, w - 24, (h - 60) / 3 - 8, C.panel, 4);
        text(g, name, 24, y + 16, 14, C.text);
      });
    },
    live(g, w, h, t) {
      for (let row = 0; row < 3; row++) {
        const px = 24;
        const py = 52 + row * ((h - 60) / 3) + 30;
        const pw = w - 48;
        const ph = (h - 60) / 3 - 8 - 40;
        const p = t * 0.5;
        const median = trace(40 + row, p, 69, 10).map((v) => 0.25 + v * 0.3);
        const step = pw / 69;
        // Now and then a packet is lost or late, and the spread widens. It scrolls with the line.
        const spike = (i: number) => (hash(9 + row, Math.round((p + (i * 10) / 69) * 3)) > 0.93 ? 1 + row : 0);
        [0.34, 0.2, 0.08].forEach((spread, s) => {
          g.beginPath();
          median.forEach((v, i) => g.lineTo(px + i * step, py + ph - (v + spread * (1 + spike(i))) * ph));
          for (let i = 69; i >= 0; i--) g.lineTo(px + i * step, py + ph - (median[i] - spread * 0.6) * ph);
          g.closePath();
          g.globalAlpha = 0.16 + s * 0.12;
          g.fillStyle = C.muted;
          g.fill();
          g.globalAlpha = 1;
        });
        area(g, px, py, pw, ph, median, C.green, false);
      }
    },
  },

  devices: {
    rate: 1,
    base(g, w, h) {
      const { cw, ch } = deviceGrid(w, h);
      for (let i = 0; i < 36; i++) {
        const x = 12 + (i % 6) * (cw + 10);
        const y = 54 + Math.floor(i / 6) * (ch + 10);
        rect(g, x, y, cw, ch, C.panel, 3);
        text(g, `${['core', 'dist', 'edge', 'olt', 'sw', 'srv'][Math.floor(i / 6)]}-${(i % 6) + 1}`, x + 14, y + ch / 2 + 1, 13, C.text, MONO);
      }
    },
    live(g, w, h, t) {
      const { cw, ch } = deviceGrid(w, h);
      // Most devices are up. Every few seconds one or two raise a warning, and now and then one goes down.
      for (let i = 0; i < 36; i++) {
        const roll = hash(i + 300, Math.floor(t / 5));
        rect(g, 12 + (i % 6) * (cw + 10), 54 + Math.floor(i / 6) * (ch + 10), 5, ch, roll < 0.01 ? C.red : roll < 0.05 ? C.amber : C.green, 2);
      }
    },
  },

  config: {
    rate: 1 / 1.2,
    live(g, w, _h, t) {
      const n = Math.floor(t / 1.2);
      for (let i = 0; i < 14; i++) {
        const k = n + i;
        const [mark, line] = CONFIG[k % CONFIG.length];
        const y = 62 + i * 25;
        if (mark !== ' ') {
          g.globalAlpha = 0.16;
          g.fillStyle = mark === '+' ? C.green : C.red;
          g.fillRect(0, y - 12, w, 25);
          g.globalAlpha = 1;
        }
        text(g, String((k % CONFIG.length) + 1), 34, y, 13, C.muted, MONO, 'right');
        text(g, mark, 52, y, 13, mark === '+' ? C.green : mark === '-' ? C.red : C.muted, MONO);
        text(g, line, 72, y, 13, C.text, MONO);
      }
    },
  },

  dns: {
    rate: 10,
    base(g, w) {
      const split = w * 0.58;
      gridLines(g, 20, 70, split - 30, 170);
      text(g, 'Queries', 20, 262, 14, C.muted);
      rect(g, 20, 282, 12, 12, C.teal, 2);
      text(g, 'Allowed', 40, 288, 13, C.text);
      rect(g, 120, 282, 12, 12, C.red, 2);
      text(g, 'Blocked', 140, 288, 13, C.text);
      text(g, 'Blocked by category', split + 10, 64, 14, C.muted);
      ['Malicious domains', 'Phishing and fraud', 'Botnet C&C'].forEach((name, i) => {
        text(g, name, split + 10, 92 + i * 62, 15, C.text);
        rect(g, split + 10, 108 + i * 62, w - split - 36, 12, C.line, 6);
      });
    },
    live(g, w, _h, t) {
      const split = w * 0.58;
      area(g, 20, 70, split - 30, 170, trace(91, t * 0.35, 44, 6), C.teal);
      area(g, 20, 70, split - 30, 170, trace(92, t * 0.35, 44, 6).map((v) => v * 0.3), C.red);
      [0.8, 0.55, 0.32].forEach((share, i) => {
        const level = Math.min(1, share * (0.86 + 0.35 * (wave(400 + i, t * 0.15) - 0.18)));
        rect(g, split + 10, 108 + i * 62, (w - split - 36) * level, 12, C.red, 6);
      });
    },
  },

  vms: {
    rate: 3,
    base(g, w, h) {
      rect(g, 0, 41, 150, h - 41, C.panel, 0);
      ['pve-1', 'pve-2', 'pve-3'].forEach((name, i) => text(g, name, 24, 66 + i * 30, 14, i === 0 ? C.teal : C.text, MONO));
      ['monitoring', 'flow', 'dns-1', 'dns-2', 'syslog', 'speedtest', 'backup'].forEach((name, i) => {
        const y = 62 + i * 44;
        g.fillStyle = C.green;
        g.beginPath();
        g.arc(176, y, 6, 0, Math.PI * 2);
        g.fill();
        text(g, name, 194, y, 15, C.text, MONO);
        rect(g, w - 280, y - 9, 110, 8, C.line, 4);
        rect(g, w - 280, y + 3, 110, 8, C.line, 4);
        text(g, 'CPU', w - 150, y - 5, 12, C.muted);
        text(g, 'RAM', w - 150, y + 7, 12, C.muted);
      });
    },
    live(g, w, _h, t) {
      for (let i = 0; i < 7; i++) {
        const y = 62 + i * 44;
        rect(g, w - 280, y - 9, 110 * wave(200 + i, t * 0.2), 8, C.teal, 4);
        rect(g, w - 280, y + 3, 110 * (0.3 + 0.45 * wave(300 + i, t * 0.04)), 8, C.blue, 4);
      }
    },
  },

  pppoe: {
    rate: 4,
    base(g, w) {
      const split = w * 0.58;
      gridLines(g, 20, 70, split - 30, 170);
      text(g, 'Active sessions', 20, 262, 14, C.muted);
      rect(g, 20, 282, 12, 12, C.teal, 2);
      text(g, 'Online', 40, 288, 13, C.text);
      rect(g, 120, 282, 12, 12, C.red, 2);
      text(g, 'Dropped', 140, 288, 13, C.text);
      text(g, 'Sessions by router', split + 10, 64, 14, C.muted);
      ['bng-1', 'bng-2', 'nas-1', 'nas-2', 'nas-3'].forEach((name, i) => {
        text(g, name, split + 10, 92 + i * 46, 14, C.text, MONO);
        rect(g, split + 10, 106 + i * 46, w - split - 36, 10, C.line, 5);
      });
    },
    live(g, w, _h, t) {
      const split = w * 0.58;
      // Sessions stay high and drift a little, and a few drop now and then.
      area(g, 20, 70, split - 30, 170, trace(95, t * 0.2, 44, 6).map((v) => 0.45 + v * 0.5), C.teal);
      area(g, 20, 70, split - 30, 170, trace(96, t * 0.2, 44, 6).map((v) => v * 0.18), C.red);
      [0.9, 0.78, 0.62, 0.5, 0.36].forEach((share, i) => {
        const level = Math.min(1, share * (0.9 + 0.2 * (wave(410 + i, t * 0.08) - 0.18)));
        rect(g, split + 10, 106 + i * 46, (w - split - 36) * level, 10, C.teal, 5);
      });
    },
  },

  alerts: {
    rate: 1 / 2.4,
    live(g, w, _h, t) {
      // A new alert arrives at the top and the older ones move down.
      const n = Math.floor(t / 2.4);
      for (let i = 0; i < 4; i++) {
        const [tint, title, status] = ALERTS[(((n - i) % ALERTS.length) + ALERTS.length) % ALERTS.length];
        const y = 56 + i * 86;
        rect(g, 14, y, w - 28, 76, C.panel, 5);
        rect(g, 14, y, 6, 76, C[tint], 3);
        text(g, title, 40, y + 28, 22, C.text);
        text(g, status, 40, y + 54, 17, C.muted);
      }
    },
  },
};

/**
 * Logical size of a screen picture, by where the screen stands: the wall's TVs are wide (the shape of `TV` in
 * `ControlRoom.ts`), the desk's monitors are 16:9 and the tablet is 4:3. The canvas is drawn at `scale` times this for sharpness.
 */
const SCREEN_SIZE: Record<ScreenGroup, { w: number; h: number }> = { wall: { w: 1097, h: 432 }, desk: { w: 768, h: 432 }, tablet: { w: 576, h: 432 } };

const TITLES: Record<ScreenKind, [string, string]> = {
  map: ['Network map', 'Weathermap'], traffic: ['Interface traffic', 'Cacti'], flow: ['Traffic flows', 'Akvorado'],
  latency: ['Latency and loss', 'SmokePing'],
  devices: ['Devices', 'LibreNMS'], config: ['Configuration changes', 'Oxidized'],
  dns: ['Protective DNS', 'BIND 9 · PowerDNS'], vms: ['Virtual machines', 'Proxmox VE'], pppoe: ['PPPoE sessions', 'BNG · NAS'],
  alerts: ['Alerts', 'Telegram'],
};

export interface LiveScreen {
  /** The picture, to be used as a texture. */
  canvas: HTMLCanvasElement;
  /** Paints the picture as it looks at time t, in seconds. Returns false, and paints nothing, if it has not changed since the last call. */
  update: (t: number) => boolean;
  /** Whether the picture is the dark one. */
  readonly dark: boolean;
  /** Switches between the light and the dark picture. The next update paints it. */
  setDark: (dark: boolean) => void;
  /** Changes how many pixels the picture has. The canvas is cleared, so the next update paints it again. */
  setScale: (scale: number) => void;
  /** How many screenshots it has. With none it only has the drawn picture. */
  readonly slides: number;
  /** The screenshot on show. */
  readonly slide: number;
  /** Shows another screenshot, going round at either end. The next update paints it. */
  setSlide: (index: number) => void;
  /** Settles once the first screenshot is ready to draw, or has failed, in which case the drawn picture stands in for it. */
  readonly ready: Promise<void>;
}

/** The colour of a screenshot's left edge, for the bars at its sides when it does not fill the screen. */
let probe: CanvasRenderingContext2D | undefined;
const edges = new WeakMap<HTMLImageElement, string>();
const edgeOf = (img: HTMLImageElement) => {
  let colour = edges.get(img);
  if (!colour) {
    if (!probe) {
      const one = document.createElement('canvas');
      one.width = one.height = 1;
      probe = one.getContext('2d', { willReadFrequently: true })!;
    }
    probe.drawImage(img, 0, Math.floor(img.naturalHeight / 2), 1, 1, 0, 0, 1, 1);
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
    edges.set(img, (colour = `rgb(${r} ${g} ${b})`));
  }
  return colour;
};

/**
 * A screen shows the screenshots in `images` one at a time, whole and centred. Until a screenshot has loaded, or if it
 * fails to, and for a screen that has none, it shows the picture of the tool drawn here.
 */
export const createScreen = (kind: ScreenKind, group: ScreenGroup, scale: number, dark: boolean, images: string[] = []): LiveScreen => {
  const { w, h } = SCREEN_SIZE[group];
  const spec = KINDS[kind];
  const words = group === 'wall' ? 1.3 : 1;
  const canvasOf = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    return canvas;
  };

  const base = canvasOf();
  const b = base.getContext('2d')!;
  const paintBase = () => {
    C = dark ? DARK : LIGHT;
    T = words;
    b.setTransform(scale, 0, 0, scale, 0, 0);
    frame(b, w, h, ...TITLES[kind]);
    spec.base?.(b, w, h);
  };
  paintBase();

  const canvas = canvasOf();
  const g = canvas.getContext('2d')!;
  let last = NaN;
  let slide = 0;
  /** The screenshot last drawn. It stays up while the one stepped to is still loading, so the drawn picture never flashes between them. */
  let on: HTMLImageElement | undefined;
  /** The light and the dark screenshots, loaded as each is first needed. */
  const pics: HTMLImageElement[][] = [[], []];
  const pic = (i: number, isDark = dark) => {
    const list = pics[+isDark];
    if (!list[i]) {
      const img = (list[i] = new Image());
      img.src = isDark ? darkShot(images[i]) : images[i];
      // Decoded before it is needed, so drawing it later costs nothing. It paints on the next update.
      img.decode().then(() => (last = NaN), () => undefined);
    }
    return list[i];
  };
  const shot = () => {
    const img = images.length ? pic(slide) : undefined;
    return img?.complete && img.naturalWidth ? img : undefined;
  };
  return {
    canvas,
    get dark() {
      return dark;
    },
    slides: images.length,
    get slide() {
      return slide;
    },
    // The other theme's first screenshot follows, so changing theme swaps it at once.
    ready: images.length ? pic(0).decode().then(() => void pic(0, !dark), () => undefined) : Promise.resolve(),
    setSlide(index) {
      if (!images.length) return;
      slide = ((index % images.length) + images.length) % images.length;
      last = NaN;
    },
    update(t) {
      const img = shot() ?? on;
      const step = img ? 0 : Math.floor(t * spec.rate);
      if (step === last) return false;
      last = step;
      if (img) {
        on = img;
        const k = Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
        const sw = img.naturalWidth * k;
        const sh = img.naturalHeight * k;
        g.fillStyle = edgeOf(img);
        g.fillRect(0, 0, canvas.width, canvas.height);
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, (canvas.width - sw) / 2, (canvas.height - sh) / 2, sw, sh);
        // Both neighbours are loaded ahead, so stepping either way is instant.
        pic((slide + 1) % images.length);
        pic((slide + images.length - 1) % images.length);
        return true;
      }
      C = dark ? DARK : LIGHT;
      T = words;
      g.save();
      g.drawImage(base, 0, 0);
      g.scale(scale, scale);
      spec.live(g, w, h, t);
      g.restore();
      return true;
    },
    setDark(next) {
      if (next === dark) return;
      dark = next;
      paintBase();
      last = NaN;
    },
    setScale(next) {
      if (next === scale) return;
      scale = next;
      for (const c of [base, canvas]) {
        c.width = Math.round(w * scale);
        c.height = Math.round(h * scale);
      }
      paintBase();
      last = NaN;
    },
  };
};
