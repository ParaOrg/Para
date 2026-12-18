import { Button } from '@/design-system/primitives/button';
import { ROUTE_VOTES_SHOWN_FROM, type RouteVotes } from '@/features/routes/model/route-vote-schema';

interface RouteVoteCountsProps {
  /** The route's votes by answer, or where reading them has got to. */
  votes: RouteVotes | 'loading' | 'error';
  /** Reads them again; offered only when the read failed. */
  onRetry?: () => void;
}

/** What the published map does with a route's votes, by how many it has. */
const shownNote = (total: number): string =>
  total >= ROUTE_VOTES_SHOWN_FROM
    ? 'Commuters see its confidence level from the next publish.'
    : `Commuters see a confidence level from ${ROUTE_VOTES_SHOWN_FROM} votes.`;

/**
 * A route's votes as only editors see them (ADR 0017): Yes, Maybe and No counted, under 5 too,
 * and whether commuters see a level from them. A stand-in look in the route facts' own box, until
 * the owner draws it.
 */
export function RouteVoteCounts({ votes, onRetry }: RouteVoteCountsProps) {
  if (votes === 'loading') {
    return (
      <p role="status" className="px-3 pb-4 font-sn-pro text-sm text-content-quaternary">
        Reading the votes…
      </p>
    );
  }
  if (votes === 'error') {
    return (
      <div className="flex flex-col items-start gap-2 px-3 pb-4 font-sn-pro">
        <p role="alert" className="text-sm text-content-error">
          Couldn&apos;t read this route&apos;s votes. Check the connection and try again.
        </p>
        <Button variant="secondary" label="Try again" onClick={onRetry} />
      </div>
    );
  }
  const total = votes.yes + votes.maybe + votes.no;
  return (
    <div data-testid="route-vote-counts" className="flex w-full flex-col px-3 pb-4">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-2xl bg-surface-secondary p-4 text-sm">
        <dt className="text-content-tertiary">Votes</dt>
        <dd className="text-content-primary">
          {total === 0
            ? 'None yet'
            : `Yes ${votes.yes} · Maybe ${votes.maybe} · No ${votes.no} (${total})`}
        </dd>
        <dd className="col-start-2 text-xs text-content-quaternary">{shownNote(total)}</dd>
      </dl>
    </div>
  );
}
