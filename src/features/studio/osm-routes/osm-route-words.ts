import type { OsmRoute, OsmRouteSummary } from './osm-route-schema';
import { needsWorkOf } from './osm-table-filter';

/** A route's name, or its relation's number for one with none. */
export function osmRouteName({ id, name }: Pick<OsmRouteSummary, 'id' | 'name'>): string {
  return name || `Relation ${id}`;
}

/** "Philcoa to SM North EDSA", or the one end it says, or '' when it names neither. */
export function osmRouteEnds({ from, to }: Pick<OsmRouteSummary, 'from' | 'to'>): string {
  return [from, to].filter(Boolean).join(' to ');
}

/** "1 gap", "3 gaps". */
export function gapsText(count: number): string {
  return `${count} ${count === 1 ? 'gap' : 'gaps'}`;
}

/** "Needs work · 2 gaps, no stops", or null for a route that needs none. */
export function needsWorkText(summary: OsmRouteSummary): string | null {
  const reasons = needsWorkOf(summary).map((reason) => {
    if (reason === 'gaps') return gapsText(summary.gapCount);
    return reason === 'no-stops' ? 'no stops' : 'clipped';
  });
  return reasons.length === 0 ? null : `Needs work · ${reasons.join(', ')}`;
}

/** "82 m and 140 m": each gap's width, as the route's file measures it. */
export function gapWidths(gaps: OsmRoute['gaps']): string {
  const widths = gaps.map((gap) => `${Math.round(gap.metres).toLocaleString('en-US')} m`);
  return widths.length <= 1
    ? widths.join('')
    : `${widths.slice(0, -1).join(', ')} and ${widths.at(-1)}`;
}
