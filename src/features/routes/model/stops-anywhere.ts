import type { Direction, TransportMode } from './routes';

/**
 * The modes a commuter can flag down anywhere along the way, as jeepneys and most city buses are:
 * their walk ends at the nearest point of the line, and Routes near counts them when the line
 * passes near (linesNear). Every other mode is boarded only at its own
 * places: the trains, the ferry and the busway at their stations (isLineMode), and P2P at its
 * terminals. The published map says only a route's mode, so this list is the rule.
 */
export const STOPS_ANYWHERE_MODES: readonly TransportMode[] = [
  'jeepney',
  'e_jeepney',
  'uv_express',
  'bus',
  'tricycle',
];

/** Whether `v` can be boarded anywhere along its line; a route of no known mode, not. */
export function stopsAnywhere(v: Pick<Direction, 'route'>): boolean {
  const mode = v.route?.mode;
  return !!mode && STOPS_ANYWHERE_MODES.includes(mode);
}
