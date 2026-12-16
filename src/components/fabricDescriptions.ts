import type { FabricFocus } from '../three/FabricStage';

/** Text alternatives for the 3D model, one for each service it can highlight. */
export const FABRIC_DESCRIPTIONS: Record<FabricFocus, string> = {
  overview:
    'Scale model of a data hall: customer, partner and CDN cabinets connected by overhead fiber trays to a central fabric, with upstream carriers entering through a riser and virtual switch and router layers above the fabric.',
  rack: 'Model of a black server cabinet with its perforated front door open, holding a UPS, storage and compute servers, two switches and patch panels, with blinking status lights and patch cables running into cable managers.',
  colocation: 'Scale model of a data hall with the customer cabinets highlighted.',
  'ip-transit': 'Map of Asia covered in grass, with a server rack that rises in the middle of it, carries itself to Manila and opens its door, and then lines running out from the rack to cities in Japan, South Korea, Taiwan, Hong Kong, Vietnam, Thailand, Singapore, Malaysia, Indonesia and India, glowing once each is connected.',
  content: 'Scale model of a data hall showing light travelling along the wires from the CDN cache cabinets, through the Techne fabric, to a customer cabinet.',
  'metro-e': 'Scale model of two separate facilities side by side, with a link carrying light between a point A rack in the first and a point B rack in the second.',
  vxc: 'Scale model of a data hall showing one private path between a customer port and a partner port.',
  vswitch: 'Scale model of a data hall showing four cabinets joined to a virtual switch above the fabric, which learns the address behind each port, floods a frame to every port when it does not know the destination, and then sends frames to one port only.',
  vrouter: 'Scale model of a data hall showing a virtual router above the fabric routing between a customer cabinet and upstream carriers.',
  consulting: 'Scale model of a data hall zoomed to the Techne fabric rack, where an engineer pushes a server into the rack while an analyst works at a table with a laptop.',
};
