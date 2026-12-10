import type { InPara } from './osm-table-query';
import type { DrawnRoute, DrawnRoutesByRelation } from '../data/osm-route-links-read';

/** Which OSM routes are drawn in Para, as the page has it: being read, failed, or here. */
export type DrawnState =
  | { status: 'loading' }
  | { status: 'error'; onRetry: () => void }
  | { status: 'ready'; drawn: DrawnRoutesByRelation };

/** What a row or the drawer says of one route: drawn or not, still being read, or unknown. */
export type InParaState = InPara | 'loading' | 'unknown';

const NONE: readonly DrawnRoute[] = [];

/** The Para routes an OSM relation is drawn as; none for a relation never drawn. */
export function drawnRoutesOf(
  relationId: number,
  drawn: DrawnRoutesByRelation,
): readonly DrawnRoute[] {
  return drawn.get(relationId) ?? NONE;
}

export function inParaOf(relationId: number, drawn: DrawnRoutesByRelation): InPara {
  return drawnRoutesOf(relationId, drawn).length > 0 ? 'yes' : 'no';
}

export function inParaStateOf(relationId: number, state: DrawnState): InParaState {
  if (state.status === 'loading') return 'loading';
  if (state.status === 'error') return 'unknown';
  return inParaOf(relationId, state.drawn);
}
