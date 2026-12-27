import postgres from 'postgres';

import type { ReportToSubmit, SubmitAnswer } from './report';

const ANSWERS: readonly SubmitAnswer[] = [
  'sent',
  'bad_kind',
  'bad_note',
  'unknown_route',
  'busy',
  'route_full',
  'full',
];

const isAnswer = (value: unknown): value is SubmitAnswer =>
  ANSWERS.some((answer) => answer === value);

/**
 * Sends one report to report.submit_route_report, connected as report_sender through Hyperdrive,
 * never to Supabase directly: a Worker checks a database's certificate against public authorities
 * and Supabase signs its own, so a direct connection could only be unencrypted. Hyperdrive holds
 * the encrypted, verified one (verify-full against Supabase's root certificate, set on the
 * Hyperdrive configuration). One connection per report, closed once answered: Hyperdrive pools
 * the real ones, so statements are not prepared. Throws when the database does not answer or answers
 * something else, and the caller says only that it is unavailable.
 */
export async function submitRouteReport(
  connectionString: string,
  report: ReportToSubmit,
  waitUntil: (promise: Promise<unknown>) => void,
): Promise<SubmitAnswer> {
  const sql = postgres(connectionString, {
    max: 1,
    prepare: false,
    fetch_types: false,
    connect_timeout: 5,
    idle_timeout: 5,
  });
  try {
    const rows = await sql`
      select report.submit_route_report(
        ${report.routeId}::uuid, ${report.directionId ?? null}::uuid, ${report.kind}, ${report.note ?? null}
      ) as answer`;
    const answer: unknown = rows[0]?.answer;
    if (!isAnswer(answer)) throw new Error('report: an answer the Worker does not know');
    return answer;
  } finally {
    waitUntil(sql.end({ timeout: 5 }));
  }
}
