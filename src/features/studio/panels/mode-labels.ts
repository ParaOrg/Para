import type { TransportMode } from '@/features/routes/model/routes';

/** Each mode as the studio names it, in the order its pickers list them. */
export const MODES: { value: TransportMode; label: string }[] = [
  { value: 'jeepney', label: 'Jeep' },
  { value: 'e_jeepney', label: 'Modern e-jeep' },
  { value: 'uv_express', label: 'UV Express' },
  { value: 'bus', label: 'Bus' },
  { value: 'p2p', label: 'P2P bus' },
  { value: 'tricycle', label: 'Tricycle' },
  { value: 'lrt', label: 'LRT' },
  { value: 'mrt', label: 'MRT' },
  { value: 'ferry', label: 'Ferry' },
  { value: 'busway', label: 'EDSA Carousel' },
];
