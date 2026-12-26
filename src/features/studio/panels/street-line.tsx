import { routeStreets } from '../drawing/streets';
import type { Drawing } from '../drawing/use-drawing';

/** The streets a line runs along, in order: for a jeepney they say more than its two terminals do. */
export function StreetLine({ segments }: Pick<Drawing, 'segments'>) {
  const { names, straight } = routeStreets(segments);
  if (names.length === 0) return null;
  return (
    <p data-testid="save-streets" className="shrink-0 text-sm/5 text-para-text-secondary">
      via {names.join(' → ')}
      {straight > 0 && ` · and ${straight} straight ${straight === 1 ? 'stretch' : 'stretches'}`}
    </p>
  );
}
