import { ContributionRow } from './contribution-row';
import type { Contribution } from '../data/contributions-read';

interface ContributionListProps {
  contributions: readonly Contribution[];
  onOpen: (id: string) => void;
  onPoint: (id: string | null) => void;
}

/** The recordings the map shows, the same ones in the same order: the map's text for anyone not looking at it. */
export function ContributionList({ contributions, onOpen, onPoint }: ContributionListProps) {
  return (
    <ul
      aria-label="Recordings"
      className="divide-y divide-border-primary border-b border-border-primary"
    >
      {contributions.map((c) => (
        <li key={c.id}>
          <ContributionRow contribution={c} onOpen={onOpen} onPoint={onPoint} />
        </li>
      ))}
    </ul>
  );
}
