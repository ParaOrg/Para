import { RouteConfidenceLine } from './route-confidence-line';
import { RouteVoteRow } from './route-vote-row';
import { useRouteVote } from './use-route-vote';
import { confidenceOf } from '../model/confidence-level';
import type { RouteVotes } from '../model/route-vote-schema';

interface TripVotesProps {
  /** The trip's route: a vote is on the route, both its directions alike. */
  routeId: string;
  /** Its votes in the published map (usePublishedVotes); absent under 5. */
  votes: RouteVotes | undefined;
}

/**
 * The public map's trip card, at its foot: the route's confidence level for everyone, and
 * "Is this route right?" for a signed-in commuter to answer (ADR 0017). Keyed by route where it is
 * drawn, so a trip switched to another route starts its row afresh.
 */
export function TripVotes({ routeId, votes }: TripVotesProps) {
  const vote = useRouteVote(routeId);
  return (
    <section data-testid="trip-votes" className="flex w-full flex-col gap-3 px-4 pb-6">
      <RouteConfidenceLine confidence={confidenceOf(votes)} />
      <RouteVoteRow
        isSignedIn={vote.isSignedIn}
        chosen={vote.chosen}
        sending={vote.sending}
        outcome={vote.outcome}
        onVote={vote.onVote}
      />
    </section>
  );
}
