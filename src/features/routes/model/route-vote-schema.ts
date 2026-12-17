import * as z from 'zod/mini';

/*
 * A signed-in commuter's answer to "Is this route right?", and a route's votes as the published
 * map carries them (docs/adr/0017-commuters-vote-on-a-route-when-signed-in.md). The public map sends
 * a vote to /api/vote and the site Worker checks it with the same schema, so the two cannot
 * disagree on what a vote is.
 */

/** Mirrors the `answer` check in supabase/migrations/20261217090000_route_vote.sql. */
export const ROUTE_VOTE_ANSWERS = ['yes', 'maybe', 'no'] as const;
export type RouteVoteAnswer = (typeof ROUTE_VOTE_ANSWERS)[number];

/**
 * A route's votes reach the published map only from this many. The database's
 * public.route_vote_counts() holds the same number; a unit check compares the two.
 */
export const ROUTE_VOTES_SHOWN_FROM = 5;

/** One vote as the page sends it. Who votes is the session's account, never the body's. */
export const routeVoteSchema = z.object({
  routeId: z.uuid(),
  answer: z.enum(ROUTE_VOTE_ANSWERS),
});
export type RouteVote = z.infer<typeof routeVoteSchema>;

const voteCountSchema = z.int().check(z.minimum(0));

/**
 * A route's votes in the published index, under its id in `route_votes`: present only from
 * ROUTE_VOTES_SHOWN_FROM.
 */
export const routeVotesSchema = z.object({
  yes: voteCountSchema,
  maybe: voteCountSchema,
  no: voteCountSchema,
});
export type RouteVotes = z.infer<typeof routeVotesSchema>;
