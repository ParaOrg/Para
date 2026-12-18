import { ROUTE_VOTES_SHOWN_FROM, type RouteVotes } from './route-vote-schema';

/**
 * A route's confidence level, worked out on the page from its published votes (ADR 0017): the
 * publish counts, and this decides what the counts say, so the rule can change without a publish.
 */

export type ConfidenceLevel = 'high' | 'mixed' | 'low';

export interface RouteConfidence {
  level: ConfidenceLevel;
  /** Every vote the route has, whatever its answer. */
  votes: number;
}

/** A Maybe weighs half a Yes: the rider thinks the route is mostly right. */
const MAYBE_WEIGHT = 0.5;
/** From this share of Yes the route reads as right. */
const HIGH_FROM = 0.75;
/** Under this share the route reads as wrong; between the two, riders are split. */
const LOW_UNDER = 0.4;

/**
 * What a route's votes say, or null while it has fewer than ROUTE_VOTES_SHOWN_FROM: the published
 * map carries none under that, and a level is never worked out from fewer even if it did.
 */
export function confidenceOf(votes: RouteVotes | undefined): RouteConfidence | null {
  if (!votes) return null;
  const total = votes.yes + votes.maybe + votes.no;
  if (total < ROUTE_VOTES_SHOWN_FROM) return null;
  const share = (votes.yes + votes.maybe * MAYBE_WEIGHT) / total;
  if (share >= HIGH_FROM) return { level: 'high', votes: total };
  if (share < LOW_UNDER) return { level: 'low', votes: total };
  return { level: 'mixed', votes: total };
}
