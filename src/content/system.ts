import type { PANEL_IDS } from '../constants';

/** The explanation panel that stands beside a chosen screen, and the gap between them, in CSS pixels. The panel is 25rem wide. */
export const PANEL = { width: 400, gap: 24 };

/** The words over the room, and the list and closing line under it. */
export const COMMAND_CENTER = {
  eyebrow: 'Where every heartbeat of the network matters',
  title: 'Command Center',
  intro: 'End-to-end Network Operations Centers designed, built, and managed for ISPs. Tap any screen to explore live monitoring in action.',
  tags: ['Video wall', 'Monitoring', 'Network maps', '24/7 alerts'],
  watchTitle: 'Systems on watch',
  /** Each row is a button that zooms the room to `screen`, one of the ids in `SYSTEM_SCREENS`. */
  watch: [
    { name: 'Network maps', note: 'Live topology', screen: 'map' },
    { name: 'LibreNMS', note: 'Device & port polling', screen: 'devices' },
    { name: 'Cacti', note: 'Traffic graphs', screen: 'traffic' },
    { name: 'SmokePing', note: 'Latency & loss', screen: 'latency' },
    { name: 'Akvorado', note: 'Flow analytics', screen: 'flow' },
    { name: 'Oxidized', note: 'Config backup', screen: 'config' },
    { name: 'PDNS', note: 'Protective DNS', screen: 'dns' },
    { name: 'PPPoE', note: 'Subscriber sessions', screen: 'pppoe' },
    { name: 'Alerting', note: '24/7 escalation', screen: 'alerts' },
  ],
  closing: 'Deployed, tuned and managed by Techne engineers',
};

/** The dark twin of a light screenshot: `map-1.webp` has `map-1-dark.webp`. */
export const darkShot = (src: string) => src.replace(/\.webp$/, '-dark.webp');

/** What a screen draws. The scene paints each kind onto its own texture. */
export type ScreenKind =
  | 'map'
  | 'traffic'
  | 'flow'
  | 'latency'
  | 'devices'
  | 'config'
  | 'dns'
  | 'vms'
  | 'pppoe'
  | 'alerts';

/** Where a screen stands in the room: the video wall (4 TVs, 2 across and 2 high), the 5 monitors on the desk, or the tablet at the desk's center. */
export type ScreenGroup = 'wall' | 'desk' | 'tablet';

/** The screenshots `name-1.webp` … `name-count.webp` in `public/noc-builds`, converted from the originals in `techne-systems`. Each is the light picture; its dark twin sits beside it (see `darkShot`). */
const shots = (name: string, count: number) => Array.from({ length: count }, (_, i) => `/noc-builds/${name}-${i + 1}.webp`);

export interface SystemScreen {
  id: string;
  group: ScreenGroup;
  kind: ScreenKind;
  /** The short name on the button and the heading of the explanation. */
  name: string;
  /** The tool behind the screen, shown above the heading. */
  tools: string;
  summary: string;
  points: string[];
  /** Screenshots of the real tool, shown on the monitor in turn. A screen without any shows a drawn picture of the tool instead. */
  images?: string[];
  /** A related page. Defaults to System integration. */
  more?: { label: string; page: keyof typeof PANEL_IDS };
}

/**
 * The monitoring and operations tools Techne deploys and supports, one screen each, with the explanation that opens
 * beside it. The words are Techne's own, supplied for this page. The order is the order in the room: the wall left to
 * right and top to bottom, then the desk left to right, then the tablet.
 */
export const SYSTEM_SCREENS: SystemScreen[] = [
  {
    id: 'map',
    group: 'wall',
    kind: 'map',
    name: 'Live network map',
    tools: 'Weathermap',
    images: shots('map', 9),
    summary: 'Your whole network on one screen. Every link is coloured by how busy it is, so congestion and outages stand out at a glance.',
    points: [
      'Engineers spot a red or down link in seconds, without opening a single router.',
      'Shift handovers are faster, because everyone sees the same picture of the network.',
      'Easy to explain an incident to management or clients by pointing at the map.',
    ],
  },
  {
    id: 'traffic',
    group: 'wall',
    kind: 'traffic',
    name: 'Traffic graphs',
    tools: 'Cacti',
    images: shots('traffic', 2),
    summary: 'Long-term traffic graphs for every port and uplink.',
    points: [
      'Shows daily peak hours, so maintenance can be scheduled at quiet times.',
      'Flags links nearing capacity early, giving time to upgrade before customers feel it.',
      'Provides ready-made usage graphs for client reports and billing checks.',
    ],
  },
  {
    id: 'flow',
    group: 'wall',
    kind: 'flow',
    name: 'Flow analytics',
    tools: 'Akvorado',
    images: shots('flow', 2),
    summary: 'Shows where your traffic really goes, by network, peer and customer.',
    points: [
      'Answers “who is using the bandwidth?” in seconds during a spike.',
      'Helps spot DDoS attacks or abnormal traffic quickly.',
      'Gives the data to decide which peering or transit links are worth adding.',
    ],
  },
  {
    id: 'latency',
    group: 'wall',
    kind: 'latency',
    name: 'Latency & packet loss',
    tools: 'SmokePing',
    images: shots('latency', 2),
    summary: 'Measures latency, jitter and packet loss to key destinations around the clock.',
    points: [
      'Catches “slow internet” problems that uptime monitoring misses.',
      'Proves whether an issue is in your network or upstream, which settles disputes with providers.',
      'Gives a history to check when a customer says “it was slow last night”.',
    ],
  },
  {
    id: 'devices',
    group: 'desk',
    kind: 'devices',
    name: 'Device & port monitoring',
    tools: 'LibreNMS',
    images: shots('devices', 4),
    summary: 'Automatically finds and monitors every router, switch and server.',
    points: [
      'New devices are picked up automatically, with no manual setup for each one.',
      'One place to check device health: uptime, CPU, temperature, port errors.',
      'Alerts on problems like a failing port or overheating switch before they cause an outage.',
    ],
  },
  {
    id: 'config',
    group: 'desk',
    kind: 'config',
    name: 'Config backup',
    tools: 'Oxidized',
    images: shots('config', 2),
    summary: 'Automatically backs up every router and switch configuration, with full change history.',
    points: [
      'If a change breaks something, engineers see exactly what changed and roll back fast.',
      'A dead device can be replaced and restored from the last saved config in minutes.',
      'Keeps a clear record of who changed what, useful for audits and troubleshooting.',
    ],
    more: { label: 'Core network configuration', page: 'CORE_CONFIG' },
  },
  {
    id: 'dns',
    group: 'desk',
    kind: 'dns',
    name: 'NTC-compliant Protective DNS',
    tools: 'PDNS',
    images: shots('dns', 5),
    summary:
      'Blocks known malicious, phishing and malware domains before they reach subscribers, in compliance with NTC Memorandum Circular No. 001-01-2025, which requires all ISPs to implement Protective DNS.',
    points: [
      'Compliance: meets the NTC MC No. 001-01-2025 Protective DNS requirement without building it yourself.',
      'Always current: blocklists update automatically as new threats are flagged.',
      'Fewer infections and complaints: less abuse traffic and fewer support calls.',
      'Protects your reputation: lowers the risk of your IP ranges being blacklisted.',
      'Nothing to install: every subscriber is protected automatically.',
    ],
    more: { label: 'Protective DNS integration', page: 'PROTECTIVE_DNS' },
  },
  {
    id: 'vms',
    group: 'desk',
    kind: 'vms',
    // A no-break space before the dot keeps it from starting the second line of the heading.
    name: 'Clustered virtualization\u00a0· High availability',
    tools: 'Proxmox VE',
    images: shots('vms', 1),
    summary:
      'The platform that runs the entire monitoring stack. Servers are joined in a Proxmox cluster, so every tool stays online even if a server fails.',
    points: [
      'High availability: if a server goes down, its tools restart automatically on another node, so the NOC keeps watching.',
      'No single point of failure: tools are spread across several servers, so one hardware failure can’t take the command centre offline.',
      'Maintenance without downtime: tools move live to another server, so hardware can be patched or replaced during the day.',
      'Safe updates: snapshots and scheduled backups let a failed upgrade be rolled back in minutes.',
      'Less hardware to manage: one clustered platform runs everything.',
    ],
    more: { label: 'Colocation', page: 'COLOCATION' },
  },
  {
    id: 'pppoe',
    group: 'desk',
    kind: 'pppoe',
    name: 'Subscriber session visibility',
    tools: 'Centralized PPPoE monitoring',
    images: shots('pppoe', 4),
    summary:
      'Every PPPoE subscriber session across all your BNG and NAS routers, monitored from one dashboard. See who is online, who dropped and why, in real time.',
    points: [
      'Single view: active sessions from every router and site in one place, without logging in to each device.',
      'Faster troubleshooting: look up any subscriber to see session status, uptime, IP address and disconnect history in seconds.',
      'Early outage detection: a sudden drop in active sessions on a router or area triggers an alert before complaints arrive.',
      'Authentication insight: failed logins and RADIUS issues are flagged, so account and billing problems are resolved quickly.',
      'Capacity planning: session trends per router and area show where to add capacity as your subscriber base grows.',
    ],
  },
  {
    id: 'alerts',
    group: 'tablet',
    kind: 'alerts',
    name: 'Instant alerts',
    tools: 'Telegram network alerts',
    summary: 'Critical events go straight to engineers’ phones through Telegram: link down, BGP drop, high latency.',
    points: [
      'On-duty engineers are alerted in seconds, even away from the NOC.',
      'The team sees the same alert in a group chat, so nobody duplicates work.',
      'Faster response means shorter outages and fewer customer complaints.',
    ],
  },
];
