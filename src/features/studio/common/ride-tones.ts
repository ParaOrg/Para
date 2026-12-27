import { isRailLine, type RailLine, type TransportMode } from '@/features/routes/model/routes';

/** A ride's tile in the studio's lists: its colour and its sign's (Figma N1, 170:7). */
export const RIDE_TILE = {
  jeep: 'bg-commuter-mode-jeep text-commuter-mode-on-jeep',
  // Near white, so an edge holds it on a white panel.
  ejeep: 'border border-para-border-default bg-commuter-mode-ejeep text-commuter-mode-on-ejeep',
  uv: 'bg-commuter-mode-uv text-commuter-mode-on-uv',
  bus: 'bg-commuter-mode-bus text-commuter-mode-on-bus',
  carousel: 'bg-commuter-mode-carousel text-commuter-mode-on-carousel',
  'lrt-1': 'bg-commuter-mode-lrt-1 text-commuter-mode-on-lrt-1',
  'lrt-2': 'bg-commuter-mode-lrt-2 text-commuter-mode-on-lrt-2',
  'mrt-3': 'bg-commuter-mode-mrt-3 text-commuter-mode-on-mrt-3',
  ferry: 'bg-commuter-mode-ferry text-commuter-mode-on-ferry',
  /** A tricycle, which has no colour yet, or a route whose ride is not set. */
  none: 'bg-para-surface-sunken text-para-icon-secondary',
} as const satisfies Record<string, string>;

export type RideTone = keyof typeof RIDE_TILE;

/** What a route says of its ride. */
export interface Ride {
  mode: TransportMode | null;
  /** A train line's code, which tells one LRT line from the other. */
  routeCode?: string | null;
}

const LINE_TONE = {
  'LRT-1': 'lrt-1',
  'LRT-2': 'lrt-2',
  'MRT-3': 'mrt-3',
} satisfies Record<RailLine, RideTone>;

const MODE_TONE = {
  jeepney: 'jeep',
  e_jeepney: 'ejeep',
  uv_express: 'uv',
  bus: 'bus',
  p2p: 'bus',
  tricycle: 'none',
  lrt: 'none',
  mrt: 'mrt-3',
  ferry: 'ferry',
  busway: 'carousel',
} satisfies Record<TransportMode, RideTone>;

/** The colour a route's ride wears in the studio's lists. */
export function rideTone(ride: Ride | null | undefined): RideTone {
  if (isRailLine(ride?.routeCode)) return LINE_TONE[ride.routeCode];
  return ride?.mode ? MODE_TONE[ride.mode] : 'none';
}
