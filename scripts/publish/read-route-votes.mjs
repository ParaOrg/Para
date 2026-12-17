// Reads each route's vote counts for the publish (ADR 0017), as vote_counter:
// a login role that may run vote.route_vote_counts() and nothing else, over
// the transaction pooler. Not through the REST API with the publishable key
// like the publish's other reads: the counts are granted to no API role, so
// nobody can poll them as votes come in; the published file is where everyone
// reads them, once a night.
import postgres from 'postgres';

/**
 * The counts' rows, or null when `databaseUrl` is unset (a run with no way to
 * read them: a fork, a laptop, or before the owner set the secret). Throws
 * when the database does not answer; the caller keeps the last file's votes.
 */
export async function readRouteVoteCounts(databaseUrl) {
  if (!databaseUrl) return null;
  const sql = postgres(databaseUrl, {
    max: 1,
    prepare: false,
    connect_timeout: 10,
    idle_timeout: 5,
    // The pooler's notices are not the publish's to print.
    onnotice: () => {},
  });
  try {
    return await sql`
      select route_id::text as route_id, yes_count, maybe_count, no_count
      from vote.route_vote_counts()
      order by route_id`;
  } finally {
    await sql.end({ timeout: 5 });
  }
}
