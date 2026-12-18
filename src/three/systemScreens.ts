import type { ScreenKind } from '../content/system';

/**
 * Paints the picture on each monitor in the control room. The pictures are illustrations of what each tool shows.
 * They carry no figures that could be read as live data, and they never change: the room does not animate.
 */

const C = {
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

const SANS = '"IBM Plex Sans", system-ui, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, Consolas, monospace';

/** The same picture every time: a small seeded random number generator. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Ctx = CanvasRenderingContext2D;

const text = (g: Ctx, s: string, x: number, y: number, size: number, color = C.text, font = SANS, align: CanvasTextAlign = 'left') => {
  g.font = `${size}px ${font}`;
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

/** A smooth random series between 0.15 and 0.9, with an optional daily swell. */
const series = (n: number, seed: number, swell = 0.25) => {
  const rnd = seeded(seed);
  let v = 0.5;
  return Array.from({ length: n }, (_, i) => {
    v += (rnd() - 0.5) * 0.14;
    v = Math.min(0.85, Math.max(0.2, v));
    return Math.min(0.92, v + swell * Math.sin((i / n) * Math.PI * 2 - 1.2) * 0.5);
  });
};

const area = (g: Ctx, x: number, y: number, w: number, h: number, data: number[], color: string, fill = true) => {
  const step = w / (data.length - 1);
  g.beginPath();
  data.forEach((v, i) => (i ? g.lineTo(x + i * step, y + h - v * h) : g.moveTo(x, y + h - v * h)));
  if (fill) {
    g.lineTo(x + w, y + h);
    g.lineTo(x, y + h);
    g.closePath();
    g.globalAlpha = 0.28;
    g.fillStyle = color;
    g.fill();
    g.globalAlpha = 1;
    g.beginPath();
    data.forEach((v, i) => (i ? g.lineTo(x + i * step, y + h - v * h) : g.moveTo(x, y + h - v * h)));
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

const PAINT: Record<ScreenKind, (g: Ctx, w: number, h: number) => void> = {
  map(g, w, h) {
    const nodes: [number, number, string][] = [
      [0.5, 0.24, 'core-1'], [0.26, 0.4, 'core-2'], [0.74, 0.4, 'core-3'],
      [0.12, 0.7, 'dist-1'], [0.34, 0.76, 'dist-2'], [0.58, 0.76, 'dist-3'], [0.86, 0.7, 'dist-4'],
      [0.5, 0.52, 'edge-1'],
    ];
    const links: [number, number, string, string][] = [
      [0, 1, C.green, C.teal], [0, 2, C.teal, C.amber], [1, 2, C.green, C.green], [1, 3, C.green, C.green],
      [1, 4, C.teal, C.green], [2, 5, C.amber, C.red], [2, 6, C.green, C.teal], [0, 7, C.teal, C.teal],
      [7, 4, C.green, C.green], [7, 5, C.teal, C.green],
    ];
    const at = ([x, y]: [number, number, string]) => [x * w, 48 + y * (h - 56)];
    g.lineWidth = 5;
    for (const [a, b, ca, cb] of links) {
      const [ax, ay] = at(nodes[a]);
      const [bx, by] = at(nodes[b]);
      g.strokeStyle = ca;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo((ax + bx) / 2, (ay + by) / 2); g.stroke();
      g.strokeStyle = cb;
      g.beginPath(); g.moveTo((ax + bx) / 2, (ay + by) / 2); g.lineTo(bx, by); g.stroke();
    }
    for (const node of nodes) {
      const [x, y] = at(node);
      rect(g, x - 38, y - 15, 76, 30, C.panel, 5);
      g.strokeStyle = C.muted; g.lineWidth = 1; g.beginPath(); g.roundRect(x - 38, y - 15, 76, 30, 5); g.stroke();
      text(g, node[2], x, y + 1, 14, C.text, MONO, 'center');
    }
  },

  traffic(g, w, h) {
    const cw = (w - 36) / 2;
    const ch = (h - 60) / 2;
    ['xe-0/0/1', 'xe-0/0/2', 'ae0', 'ae1'].forEach((name, i) => {
      const x = 12 + (i % 2) * (cw + 12);
      const y = 52 + Math.floor(i / 2) * (ch + 8);
      rect(g, x, y, cw, ch, C.panel, 4);
      text(g, name, x + 12, y + 16, 14, C.text, MONO);
      const px = x + 12, py = y + 32, pw = cw - 24, ph = ch - 46;
      gridLines(g, px, py, pw, ph);
      area(g, px, py, pw, ph, series(48, 11 + i), C.green);
      area(g, px, py, pw, ph, series(48, 31 + i, 0.1).map((v) => v * 0.6), C.blue);
    });
  },

  flow(g, w) {
    gridLines(g, 20, 64, w - 40, 150);
    const colors = [C.teal, C.blue, '#8a7fd1', C.amber];
    const layers = colors.map((_, i) => series(40, 5 + i, 0.15).map((v) => v * 0.3 + 0.08));
    let base = new Array(40).fill(0);
    layers.forEach((layer, i) => {
      const top = layer.map((v, k) => base[k] + v);
      const step = (w - 40) / 39;
      g.beginPath();
      top.forEach((v, k) => (k ? g.lineTo(20 + k * step, 214 - v * 150 * 0.9) : g.moveTo(20, 214 - v * 150 * 0.9)));
      for (let k = 39; k >= 0; k--) g.lineTo(20 + k * step, 214 - base[k] * 150 * 0.9);
      g.closePath();
      g.globalAlpha = 0.85; g.fillStyle = colors[i]; g.fill(); g.globalAlpha = 1;
      base = top;
    });
    ['Transit A', 'Peer B', 'Content C', 'Exchange D', 'Customer E'].forEach((name, i) => {
      const y = 240 + i * 34;
      text(g, name, 20, y + 10, 15, C.muted);
      rect(g, 150, y, (w - 190) * (1 - i * 0.17), 20, i === 0 ? C.teal : C.line, 3);
    });
  },

  latency(g, w, h) {
    ['Upstream A', 'Peer B', 'Content C'].forEach((name, row) => {
      const y = 52 + row * ((h - 60) / 3);
      const rh = (h - 60) / 3 - 8;
      rect(g, 12, y, w - 24, rh, C.panel, 4);
      text(g, name, 24, y + 16, 14, C.text);
      const px = 24, py = y + 30, pw = w - 48, ph = rh - 40;
      const median = series(70, 40 + row, 0.05).map((v) => 0.25 + v * 0.3);
      const step = pw / 69;
      [0.34, 0.2, 0.08].forEach((spread, s) => {
        g.beginPath();
        median.forEach((v, i) => g.lineTo(px + i * step, py + ph - (v + spread * (1 + (i % 7 === 3 ? row : 0))) * ph));
        for (let i = 69; i >= 0; i--) g.lineTo(px + i * step, py + ph - (median[i] - spread * 0.6) * ph);
        g.closePath(); g.globalAlpha = 0.16 + s * 0.12; g.fillStyle = C.muted; g.fill(); g.globalAlpha = 1;
      });
      area(g, px, py, pw, ph, median, C.green, false);
    });
  },

  qos(g, w) {
    text(g, 'Subscriber', 22, 62, 13, C.muted);
    text(g, 'Plan usage', 220, 62, 13, C.muted);
    const rnd = seeded(77);
    for (let i = 0; i < 9; i++) {
      const y = 78 + i * 38;
      rect(g, 12, y, w - 24, 32, i % 2 ? C.bg : C.panel, 3);
      text(g, `Subscriber ${String.fromCharCode(65 + i)}`, 22, y + 16, 14, C.text);
      rect(g, 220, y + 10, w - 260, 12, C.line, 6);
      const used = 0.2 + rnd() * 0.7;
      rect(g, 220, y + 10, (w - 260) * used, 12, used > 0.82 ? C.amber : C.teal, 6);
    }
  },

  speed(g, w, h) {
    const cx = w / 2, cy = h * 0.66, r = h * 0.36;
    g.lineCap = 'round'; g.lineWidth = 26;
    g.strokeStyle = C.line; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.85, Math.PI * 2.15); g.stroke();
    g.strokeStyle = C.teal; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.85, Math.PI * 1.7); g.stroke();
    const a = Math.PI * 1.7;
    g.strokeStyle = C.text; g.lineWidth = 5;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (r - 30), cy + Math.sin(a) * (r - 30)); g.stroke();
    g.fillStyle = C.text; g.beginPath(); g.arc(cx, cy, 11, 0, Math.PI * 2); g.fill();
    g.lineCap = 'butt';
    ['Download', 'Upload', 'Latency'].forEach((name, i) => {
      const x = 40 + i * ((w - 80) / 3);
      const bw = (w - 80) / 3 - 14;
      rect(g, x, h - 76, bw, 52, C.panel, 4);
      text(g, name, x + 12, h - 60, 13, C.muted);
      rect(g, x + 12, h - 40, bw - 24, 8, C.line, 4);
      rect(g, x + 12, h - 40, (bw - 24) * [0.8, 0.55, 0.3][i], 8, i === 2 ? C.amber : C.teal, 4);
    });
  },

  devices(g, w, h) {
    const cols = 6, rows = 6, gx = 10;
    const cw = (w - 24 - gx * (cols - 1)) / cols;
    const ch = (h - 64 - gx * (rows - 1)) / rows;
    for (let i = 0; i < cols * rows; i++) {
      const x = 12 + (i % cols) * (cw + gx), y = 54 + Math.floor(i / cols) * (ch + gx);
      rect(g, x, y, cw, ch, C.panel, 3);
      rect(g, x, y, 5, ch, i === 17 ? C.amber : C.green, 2);
      text(g, `${['core', 'dist', 'edge', 'olt', 'sw', 'srv'][Math.floor(i / cols)]}-${(i % cols) + 1}`, x + 14, y + ch / 2 + 1, 13, C.text, MONO);
    }
  },

  syslog(g, w) {
    const lines: [string, string, string][] = [
      ['info', 'core-1', 'BGP neighbor session established'], ['info', 'dist-2', 'Interface xe-0/0/3 link up'],
      ['warn', 'edge-1', 'Interface utilization above threshold'], ['info', 'sw-4', 'Configuration saved by operator'],
      ['info', 'core-2', 'OSPF adjacency full'], ['err', 'dist-3', 'Interface xe-0/0/7 link down'],
      ['info', 'dist-3', 'Interface xe-0/0/7 link up'], ['info', 'srv-1', 'NTP synchronized'],
      ['warn', 'olt-2', 'Optical power low on port 5'], ['info', 'core-1', 'BFD session up'],
      ['info', 'edge-1', 'Interface utilization normal'], ['info', 'sw-2', 'STP topology change'],
      ['info', 'dist-1', 'LLDP neighbor added'], ['info', 'core-2', 'Route table updated'],
    ];
    lines.forEach(([level, host, msg], i) => {
      const y = 62 + i * 25;
      if (i % 2) { g.fillStyle = C.panel; g.fillRect(0, y - 12, w, 25); }
      text(g, level, 14, y, 13, level === 'err' ? C.red : level === 'warn' ? C.amber : C.muted, MONO);
      text(g, host, 70, y, 13, C.teal, MONO);
      text(g, msg, 150, y, 13, C.text, MONO);
    });
  },

  config(g, w) {
    const rows: [string, string][] = [
      [' ', 'interface xe-0/0/1'], [' ', '  description uplink to transit'], ['-', '  mtu 1500'], ['+', '  mtu 9000'],
      [' ', '  ip address 192.0.2.1/30'], [' ', '!'], [' ', 'router bgp 64500'], [' ', '  neighbor 192.0.2.2 remote-as 64501'],
      ['-', '  neighbor 192.0.2.2 timers 30 90'], ['+', '  neighbor 192.0.2.2 timers 10 30'], ['+', '  neighbor 192.0.2.2 bfd'],
      [' ', '!'], [' ', 'ntp server 198.51.100.1'], [' ', 'logging host 203.0.113.10'],
    ];
    rows.forEach(([mark, line], i) => {
      const y = 62 + i * 25;
      if (mark !== ' ') { g.fillStyle = mark === '+' ? 'rgba(95,197,138,0.16)' : 'rgba(217,100,89,0.16)'; g.fillRect(0, y - 12, w, 25); }
      text(g, String(i + 1), 34, y, 13, C.muted, MONO, 'right');
      text(g, mark, 52, y, 13, mark === '+' ? C.green : mark === '-' ? C.red : C.muted, MONO);
      text(g, line, 72, y, 13, C.text, MONO);
    });
  },

  dns(g, w) {
    const split = w * 0.58;
    gridLines(g, 20, 70, split - 30, 170);
    area(g, 20, 70, split - 30, 170, series(44, 91, 0.3), C.teal);
    area(g, 20, 70, split - 30, 170, series(44, 92, 0.1).map((v) => v * 0.22), C.red);
    text(g, 'Queries', 20, 262, 14, C.muted);
    rect(g, 20, 282, 12, 12, C.teal, 2); text(g, 'Allowed', 40, 288, 13, C.text);
    rect(g, 120, 282, 12, 12, C.red, 2); text(g, 'Blocked', 140, 288, 13, C.text);
    text(g, 'Blocked by category', split + 10, 64, 14, C.muted);
    ['Malicious domains', 'Phishing and fraud', 'Botnet C&C'].forEach((name, i) => {
      const y = 92 + i * 62;
      text(g, name, split + 10, y, 15, C.text);
      rect(g, split + 10, y + 16, w - split - 36, 12, C.line, 6);
      rect(g, split + 10, y + 16, (w - split - 36) * [0.8, 0.55, 0.32][i], 12, C.red, 6);
    });
  },

  vms(g, w, h) {
    rect(g, 0, 41, 150, h - 41, C.panel, 0);
    ['pve-1', 'pve-2', 'pve-3'].forEach((name, i) => {
      text(g, name, 24, 66 + i * 30, 14, i === 0 ? C.teal : C.text, MONO);
    });
    ['monitoring', 'flow', 'dns-1', 'dns-2', 'syslog', 'speedtest', 'backup'].forEach((name, i) => {
      const y = 62 + i * 44;
      g.fillStyle = C.green; g.beginPath(); g.arc(176, y, 6, 0, Math.PI * 2); g.fill();
      text(g, name, 194, y, 15, C.text, MONO);
      rect(g, w - 280, y - 9, 110, 8, C.line, 4); rect(g, w - 280, y - 9, 110 * (0.15 + ((i * 37) % 60) / 100), 8, C.teal, 4);
      rect(g, w - 280, y + 3, 110, 8, C.line, 4); rect(g, w - 280, y + 3, 110 * (0.3 + ((i * 53) % 50) / 100), 8, C.blue, 4);
      text(g, 'CPU', w - 150, y - 5, 12, C.muted); text(g, 'RAM', w - 150, y + 7, 12, C.muted);
    });
  },

  alerts(g, w) {
    const rows: [string, string, string][] = [
      [C.red, 'Interface down', 'Escalated to on-call'],
      [C.amber, 'High utilization', 'Acknowledged'],
      [C.amber, 'Anomaly in traffic', 'Open'],
      [C.green, 'Link restored', 'Resolved'],
    ];
    rows.forEach(([color, title, status], i) => {
      const y = 56 + i * 86;
      rect(g, 14, y, w - 28, 76, C.panel, 5);
      rect(g, 14, y, 6, 76, color, 3);
      text(g, title, 40, y + 28, 22, C.text);
      text(g, status, 40, y + 54, 17, C.muted);
    });
  },
};

/** Logical size of a screen picture. The canvas is drawn at `scale` times this for sharpness. */
const SCREEN_SIZE = { wide: { w: 768, h: 432 }, tablet: { w: 576, h: 432 } };

const TITLES: Record<ScreenKind, [string, string]> = {
  map: ['Network map', 'Weathermap'], traffic: ['Interface traffic', 'Cacti'], flow: ['Traffic flows', 'Akvorado'],
  latency: ['Latency and loss', 'SmokePing'], qos: ['Subscriber QoS', 'LibreQoS'], speed: ['Speed test', 'Ookla'],
  devices: ['Devices', 'LibreNMS'], syslog: ['Syslog', 'syslog'], config: ['Configuration changes', 'Oxidized'],
  dns: ['Protective DNS', 'BIND 9 · PowerDNS'], vms: ['Virtual machines', 'Proxmox VE'], alerts: ['Alerts', 'Escalation'],
};

export const paintScreen = (kind: ScreenKind, tablet: boolean, scale: number): HTMLCanvasElement => {
  const { w, h } = tablet ? SCREEN_SIZE.tablet : SCREEN_SIZE.wide;
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const g = canvas.getContext('2d')!;
  g.scale(scale, scale);
  frame(g, w, h, ...TITLES[kind]);
  PAINT[kind](g, w, h);
  return canvas;
};
