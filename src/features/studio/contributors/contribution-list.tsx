import { ContributionRow } from './contribution-row';
import type { Contribution } from '../data/contributions-read';

interface ContributionListProps {
  contributions: readonly Contribution[];
  /** Waiting ones and used ones are listed together, so each says which it is. */
  areStatesSaid: boolean;
  onOpen: (id: string) => void;
  onPoint: (id: string | null) => void;
}

/** The recordings the map shows, the same ones in the same order: the map's text for anyone not looking at it. */
export function ContributionList({
  contributions,
  areStatesSaid,
  onOpen,
  onPoint,
}: ContributionListProps) {
  return (
    // Out by the rows' own margin, so that their words line up with the panel's.
    <ul aria-label="Recordings" className="-mx-2 flex flex-col gap-1 lg:mx-0">
      {contributions.map((c) => (
        <li key={c.id}>
          <ContributionRow
            contribution={c}
            isStateSaid={areStatesSaid}
            onOpen={onOpen}
            onPoint={onPoint}
          />
        </li>
      ))}
    </ul>
  );
}
