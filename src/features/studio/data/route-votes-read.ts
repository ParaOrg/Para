import type { RouteVoteAnswer, RouteVotes } from '@/features/routes/model/route-vote-schema';

import { requireSupabase } from './supabase';

/**
 * How many votes one answer has on a route: a count the database makes, no rows read. Editors
 * read every vote (the editors' rule on `route_vote`, ADR 0017), so the count is the route's whole.
 */
async function countOf(routeId: string, answer: RouteVoteAnswer): Promise<number> {
  const { count, error } = await requireSupabase()
    .from('route_vote')
    .select('*', { count: 'exact', head: true })
    .eq('route_id', routeId)
    .eq('answer', answer);
  if (error) throw new Error(error.message);
  if (count === null) throw new Error('route_vote: the database gave no count');
  return count;
}

/**
 * A route's votes by answer, for the studio: every vote, under 5 too, where the published map
 * carries a route's only from 5.
 */
export async function fetchRouteVoteCounts(routeId: string): Promise<RouteVotes> {
  const [yes, maybe, no] = await Promise.all([
    countOf(routeId, 'yes'),
    countOf(routeId, 'maybe'),
    countOf(routeId, 'no'),
  ]);
  return { yes, maybe, no };
}
