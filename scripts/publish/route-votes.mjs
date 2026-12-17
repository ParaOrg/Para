// Each route's votes for the index the app reads (ADR 0017), from the rows
// vote.route_vote_counts() answers: counts per approved route, and only from
// ROUTE_VOTES_SHOWN_FROM votes, which the database already holds to. The
// publish holds them to it again, so a route with fewer never reaches a file
// even if the database's rule were loosened, and checks each count is one.
//
// The votes are a side of the map, never a reason to hold it back: when they
// cannot be read, or come back malformed, the map is published with the votes
// the last file had, and the run warns.
import {
  ROUTE_VOTES_SHOWN_FROM,
  routeVotesSchema,
} from '../../src/features/routes/model/route-vote-schema.ts';

/** Says why the rows read are not counts. */
export class RouteVotesError extends Error {}

/**
 * The index's `route_votes`: `{ [routeId]: { yes, maybe, no } }`, keyed in id
 * order so the file is the same each run, for the routes on the map with
 * enough votes. Null when none has: the key is then left out of the file.
 */
export function routeVotesOf(rows, routeIds) {
  const block = {};
  const sorted = [...rows].sort((a, b) => (a.route_id < b.route_id ? -1 : 1));
  for (const row of sorted) {
    const votes = routeVotesSchema.safeParse({
      yes: row.yes_count,
      maybe: row.maybe_count,
      no: row.no_count,
    });
    if (!votes.success || typeof row.route_id !== 'string') {
      throw new RouteVotesError('route_vote_counts answered a row that is not counts');
    }
    const { yes, maybe, no } = votes.data;
    if (yes + maybe + no < ROUTE_VOTES_SHOWN_FROM || !routeIds.has(row.route_id)) continue;
    block[row.route_id] = { yes, maybe, no };
  }
  return Object.keys(block).length ? block : null;
}

/**
 * The last file's votes, for the routes still on the map: what a run that
 * cannot read the votes publishes, so the counts stay as they were and
 * `published_at` does not move for them. Never an empty block in their place,
 * which would wipe every route's level for one bad read.
 */
export function keptRouteVotes(previousIndex, routeIds) {
  const block = {};
  for (const [routeId, votes] of Object.entries(previousIndex?.route_votes ?? {})) {
    const parsed = routeVotesSchema.safeParse(votes);
    if (parsed.success && routeIds.has(routeId)) block[routeId] = parsed.data;
  }
  return Object.keys(block).length ? block : null;
}

/**
 * The votes this run publishes. `read` answers the rows, null when the publish
 * has no way to read them (no secret set yet), or throws. Each case but a good
 * read keeps the last file's votes: a failure says so through `warn`, a run not
 * set up through `note`. A failure is named by its kind, never its text, which
 * can carry the connection string.
 */
export async function routeVotesOrKept({ read, previousIndex, routeIds, warn, note }) {
  const kept = () => keptRouteVotes(previousIndex, routeIds);
  let rows;
  try {
    rows = await read();
  } catch (e) {
    warn(
      `the votes could not be read (${e?.code ?? e?.name ?? 'error'}); the last file's are kept`,
    );
    return kept();
  }
  if (rows === null) {
    note("the votes are not read here (VOTE_COUNTS_DATABASE_URL unset); the last file's are kept");
    return kept();
  }
  try {
    return routeVotesOf(rows, routeIds);
  } catch (e) {
    if (!(e instanceof RouteVotesError)) throw e;
    warn(`${e.message}; the last file's votes are kept`);
    return kept();
  }
}
