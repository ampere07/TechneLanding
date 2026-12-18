import type { PANEL_IDS } from '../constants';

/** The explanation panel that stands beside a chosen screen, and the gap between them, in CSS pixels. The panel is 22rem wide. */
export const PANEL = { width: 352, gap: 24 };

/** What a screen draws. The scene paints each kind onto its own texture. */
export type ScreenKind =
  | 'map'
  | 'traffic'
  | 'flow'
  | 'latency'
  | 'qos'
  | 'speed'
  | 'devices'
  | 'syslog'
  | 'config'
  | 'dns'
  | 'vms'
  | 'alerts';

/** Where a screen stands in the room: the video wall (3 across, 2 high), the desk arc, or the tablet at the desk's center. */
export type ScreenGroup = 'wall' | 'desk' | 'tablet';

export interface SystemScreen {
  id: string;
  group: ScreenGroup;
  kind: ScreenKind;
  /** The short name on the button and the heading of the explanation. */
  name: string;
  /** The tools behind the screen. Only tools the site already lists as ones Techne deploys and supports. */
  tools: string;
  summary: string;
  points: string[];
  /** A related page. Defaults to System integration. */
  more?: { label: string; page: keyof typeof PANEL_IDS };
}

/**
 * The monitoring and operations tools Techne deploys and supports, one screen each. The order is the order in
 * the room: the wall left to right and top to bottom, then the desk left to right, then the tablet.
 */
export const SYSTEM_SCREENS: SystemScreen[] = [
  {
    id: 'map',
    group: 'wall',
    kind: 'map',
    name: 'Network map',
    tools: 'Weathermap',
    summary: 'Draws your routers, switches and the links between them on one map, and colors each link by how full it is.',
    points: [
      'A congested or down link stands out without opening a device',
      'Reads the same interface counters as the traffic graphs',
      'Shows the whole network on one screen for the NOC',
    ],
  },
  {
    id: 'traffic',
    group: 'wall',
    kind: 'traffic',
    name: 'Interface traffic',
    tools: 'Cacti',
    summary: 'Graphs the traffic on each port over time, polled from the devices over SNMP.',
    points: [
      'History from the last few minutes to the last year',
      'Capacity planning from real growth, not guesses',
      'One graph per port on routers and switches',
    ],
  },
  {
    id: 'flow',
    group: 'wall',
    kind: 'flow',
    name: 'Traffic flows',
    tools: 'Akvorado',
    summary: 'Collects NetFlow and IPFIX from your routers and shows who is sending traffic, to where, and through which network.',
    points: [
      'Top sources, destinations, networks and ports',
      'Shows where traffic enters and leaves, to inform peering and transit',
      'Uses the same NetFlow and IPFIX export that our virtual services offer',
    ],
  },
  {
    id: 'latency',
    group: 'wall',
    kind: 'latency',
    name: 'Latency and loss',
    tools: 'SmokePing',
    summary: 'Sends probes to targets on a schedule and plots round-trip time and packet loss over time.',
    points: [
      'Loss and jitter show up as a wider band around the median',
      'Reveals a degraded path while the link is still up',
      'A record to compare against after a change',
    ],
  },
  {
    id: 'qos',
    group: 'wall',
    kind: 'qos',
    name: 'Subscriber QoS',
    tools: 'LibreQoS',
    summary: 'Shapes subscriber traffic on an ISP network so one heavy user cannot crowd out everyone else.',
    points: [
      'Plans applied per subscriber',
      'Keeps latency low when a link is busy',
      'Built for ISP access networks',
    ],
  },
  {
    id: 'speed',
    group: 'wall',
    kind: 'speed',
    name: 'Speed test',
    tools: 'Ookla Speedtest server',
    summary: 'An ISP-grade Speedtest server gives you and your customers an accurate view of network performance.',
    points: [
      'Server configuration tuned for accurate results',
      'Customer-facing performance validation',
      'Internal capacity validation workflows',
    ],
  },
  {
    id: 'devices',
    group: 'desk',
    kind: 'devices',
    name: 'Device status',
    tools: 'LibreNMS',
    summary: 'Discovers routers, switches and servers, and tracks whether each one is up and how its ports are doing.',
    points: [
      'New devices are found automatically',
      'Alert rules follow device and port state',
      'Alerts go on to your escalation and ticketing tools',
    ],
  },
  {
    id: 'syslog',
    group: 'desk',
    kind: 'syslog',
    name: 'Syslog',
    tools: 'syslog',
    summary: 'Gathers log messages from every device in one place, so a fault can be followed across the network.',
    points: [
      'One searchable stream instead of a login per device',
      'Messages from different devices line up by time',
      'Sits alongside SNMP and flow monitoring',
    ],
  },
  {
    id: 'config',
    group: 'desk',
    kind: 'config',
    name: 'Configuration backup',
    tools: 'Oxidized, RANCID',
    summary: 'Saves each device’s configuration on a schedule and shows what changed between versions.',
    points: [
      'Every change is kept as a version you can compare',
      'Restore a known good configuration after a bad change',
      'Pairs with our core and distribution configuration work',
    ],
    more: { label: 'Core network configuration', page: 'CORE_CONFIG' },
  },
  {
    id: 'dns',
    group: 'desk',
    kind: 'dns',
    name: 'Protective DNS',
    tools: 'BIND 9, PowerDNS',
    summary: 'Monitors, filters and blocks harmful domain queries, preventing access to infrastructure used by cybercriminals.',
    points: [
      'Required of Value-Added Service providers under NTC Memorandum No. 001-01-2025',
      'Blocks malicious domains, phishing and fraud sites, and botnet command-and-control',
      'Filtering happens in real time at the resolver level',
    ],
    more: { label: 'Protective DNS integration', page: 'PROTECTIVE_DNS' },
  },
  {
    id: 'vms',
    group: 'desk',
    kind: 'vms',
    name: 'Virtual machines',
    tools: 'Proxmox VE',
    summary: 'A virtualization platform for running monitoring, DNS and other servers as virtual machines on shared hosts.',
    points: [
      'Several servers on one host instead of one box per tool',
      'We deploy and support Proxmox VE',
      'Our colocation suits monitoring and security platforms',
    ],
    more: { label: 'Colocation', page: 'COLOCATION' },
  },
  {
    id: 'alerts',
    group: 'tablet',
    kind: 'alerts',
    name: 'Alerts and escalation',
    tools: 'Threshold and anomaly alerting',
    summary: 'Turns monitoring data into alerts, and routes each one to the right person.',
    points: [
      'Threshold and anomaly alerts with escalation policies',
      'Routes directly into your existing ticketing workflows',
      'Watched by our NOC around the clock',
    ],
  },
];
