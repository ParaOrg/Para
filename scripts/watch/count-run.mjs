// One run of the usage digest: writes the last week's issue if it has none yet, and closes the
// older ones. Everything it talks to is handed in, so the unit checks can run it.

import { usageDigestIssue } from './count-digest.mjs';
import { figuresOf } from './count-figures.mjs';
import { closeOlder, digestIssues, digestWeek } from './error-digest.mjs';

/** The app's notes come a day late or more, so a week that ended on Sunday is read on Wednesday. */
const WAIT_DAYS = 2;

/** Writes the week's digest if it has none; answers its number, or null where there is no count. */
async function keepDigest({ reader, digests, issues, date, now, log }) {
  const { current } = digestIssues(issues, date);
  if (current) {
    log(`The digest of ${date} is written already: #${current.number}.`);
    return current.number;
  }
  if (!(await reader.hasCounts())) {
    log('::notice::No usage count has been kept yet, or none is left, so there is no digest.');
    return null;
  }
  const figures = figuresOf(await reader.week(date));
  const number = await digests.apply(usageDigestIssue(figures, issues, date, now));
  log(`The digest of ${date} is #${number}.`);
  return number;
}

/**
 * Keeps the digests up to date. It reads no count unless the repository is private, and logs none:
 * only the issue holds the numbers.
 */
export async function runUsageDigest({ reader, digests, now, log }) {
  if (!(await digests.isPrivate())) {
    throw new Error(
      'This repository is not private, or GitHub does not say that it is, so no usage count is read. Make it private before anything else.',
    );
  }
  const { date } = digestWeek(now, { waitDays: WAIT_DAYS });
  const issues = await digests.alertIssues({ everyPage: true });
  const number = await keepDigest({ reader, digests, issues, date, now, log });
  if (number === null) return;
  for (const action of closeOlder(digestIssues(issues, date).older, number)) {
    await digests.apply(action);
    log(`Closed the older digest #${action.number}.`);
  }
}
