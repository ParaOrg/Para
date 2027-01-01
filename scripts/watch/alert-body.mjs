// The body of an `alert` issue, and the hidden marker each issue's body ends with: how a later
// run knows which problem an issue is about. Pure.

const MARKER = /<!-- alert: (\S+) since=(\S+) failures=(\d+) -->/g;

const THE_WATCH = 'the watch (`.github/workflows/watch.yml`)';

/** The hidden marker of a problem's issue. */
export function markerOf(key, since, failures) {
  return `<!-- alert: ${key} since=${since} failures=${failures} -->`;
}

/** The key, start and failure count an alert issue's body carries, or null for none. */
export function readMarker(body) {
  // The last one: a body ends with its own, and what it quotes comes before.
  const match = [...(body ?? '').matchAll(MARKER)].at(-1);
  if (!match) return null;
  return { key: match[1], since: match[2], failures: Number(match[3]) };
}

/** The body of an alert issue: what failed, since when, the answer and the first thing to try. */
export function alertBody(result, since, failures, now) {
  const checks = failures === 1 ? '1 check' : `${failures} checks in a row`;
  return [
    `**What failed:** ${result.title}`,
    '',
    `**Since:** ${since} (${checks})`,
    `**Last failed:** ${now}`,
    '',
    '**The answer received:**',
    '',
    '```',
    result.answer ?? '(none)',
    '```',
    '',
    `**First thing to try:** ${result.hint ?? 'Open the run linked above and read its log.'}`,
    '',
    ...(result.runbook ? [`**Runbook:** ${result.runbook}`, ''] : []),
    `_Kept by ${result.keeper ?? THE_WATCH}. It closes this issue itself when the check passes again._`,
    '',
    markerOf(result.key, since, failures),
  ].join('\n');
}
