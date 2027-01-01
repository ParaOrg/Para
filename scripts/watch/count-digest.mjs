// The weekly digest of usage counts: one issue for the week that ended, beside what the last
// digest said of the week before. Pure: no network and no clock. Its numbers are for a private
// repository alone (docs/adr/0024), and count-run.mjs sees to that.

import { markerOf, readMarker } from './alert-body.mjs';
import { FLOOR, TOO_FEW, hasAppShortShare, isOneOnly } from './count-figures.mjs';
import { digestIssues, digestKey } from './error-digest.mjs';

/** The digest, of those that show the app's share of trips closed early, that asks about the 2 seconds. */
const ASKING_DIGEST = 4;
const DAY_MS = 24 * 60 * 60 * 1000;

const PUBLISHED = /<!-- usage-digest: (\{.*\}) -->/g;
/** All a figure is made of: an issue can be edited, and its words go into the next one's table. */
const FIGURE = /^[\w .,%]{1,40}$/;

/** Two figures as one cell, said once when both are held back. */
const pair = (one, two, join) => (one === TOO_FEW && two === TOO_FEW ? one : join(one, two));
const beside = (one, two) => pair(one, two, () => `${one} / ${two}`);
const withSecond = (one, two) => pair(one, two, () => `${one} (${two})`);

/** A cell of a line that adds the two up, marked when it is about one of them alone. */
const addedUp = (cell, f) => (isOneOnly(f.addedUp) ? `${cell} (${f.addedUp})` : cell);

/** Each line of the table: its name, and its cell from a digest's figures. */
const LINES = [
  ['**Trips looked up**', (f) => `**${f.trips}**`],
  ['– app / website', (f) => beside(f.tripsApp, f.tripsWebsite)],
  ['Trips closed early', (f) => addedUp(f.tripsShort, f)],
  ['First-use success (a trip)', (f) => withSecond(f.firstUse, f.firstUseTrip)],
  [
    'Trips per active phone',
    (f) => pair(f.tripsPerPhone, f.activePhones, (trips, phones) => `${trips} (${phones} phones)`),
  ],
  [
    'Searches with no result, app / website',
    (f) => beside(f.searchesNoneApp, f.searchesNoneWebsite),
  ],
  ['Empty routes near, per 100 opens', (f) => addedUp(f.nearEmpty, f)],
  ['Map within 4 s / over 8 s or not at all', (f) => addedUp(beside(f.mapFast, f.mapSlow), f)],
  ['Offline opens', (f) => f.offline],
  ['Stale maps', (f) => f.stale],
  ['Phone-days refused (429)', (f) => f.refused],
];

/** The figures a digest's hidden line carries, as it published them, or null for none. */
export function publishedFigures(body) {
  const line = [...(body ?? '').matchAll(PUBLISHED)].at(-1)?.[1];
  if (!line) return null;
  try {
    const figures = Object.entries(JSON.parse(line));
    return figures.every(([, figure]) => typeof figure === 'string' && FIGURE.test(figure))
      ? Object.fromEntries(figures)
      : null;
  } catch {
    return null;
  }
}

/** The Monday of the week before `date`'s. */
const weekBefore = (date) => new Date(Date.parse(date) - 7 * DAY_MS).toISOString().slice(0, 10);

/** Whether this is the digest to ask in, by how many of the weeks before showed the share. */
function isAskingDigest(figures, issues, date) {
  if (!hasAppShortShare(figures)) return false;
  const shown = issues.filter(({ body }) => {
    const key = readMarker(body)?.key;
    return key && key < digestKey(date) && hasAppShortShare(publishedFigures(body));
  });
  return shown.length === ASKING_DIGEST - 1;
}

const questionOf = (figures) => [
  '**To decide: are 2 seconds still right?** A trip counts as looked up once its card has been up for 2 seconds, and four digests with the app in them have now shown the share closed sooner.',
  ...(isOneOnly(figures.addedUp)
    ? ['', `This week's share is of one alone: ${figures.addedUp}.`]
    : []),
  '',
  '- Under 10%: the 2 seconds hardly matter, and stay.',
  '- Over 30%: people open the wrong trips. Look at the design before the 2 seconds.',
  '- Between: your call.',
  '',
  'In `ParaOrg/Para`, which is public, write only the decision, such as "2 seconds stays", and never the share.',
  '',
];

const LEGEND = `"${TOO_FEW}": it rests on under ${FLOOR} phones, or visits for the website, or would give away a group that small. "under ${FLOOR}" and "all but under ${FLOOR}" count how many, in every line: they are not a percentage or a rate. "website only" and "app only": the line leaves the other out, which has too few to show. Except first-use success, a share counts cases, not phones: one phone with a stale map on 5 days is 5 phone-days.`;

/**
 * The digest's issue.
 *
 * @param {Record<string, string>} figures What `figuresOf` of count-figures.mjs answers.
 * @param {object[]} issues Every digest so far, open and closed.
 * @param {string} date The week's Monday.
 */
export function usageDigestIssue(figures, issues, date, now) {
  const last = publishedFigures(digestIssues(issues, weekBefore(date)).current?.body);
  // A line added since has nothing to repeat.
  const unknown = Object.fromEntries(Object.keys(figures).map((name) => [name, '–']));
  const before = last && { ...unknown, ...last };
  return {
    type: 'create',
    title: `Usage digest, week of ${date}`,
    body: [
      '| | This week | The week before |',
      '| --- | --- | --- |',
      ...LINES.map(
        ([name, cell]) => `| ${name} | ${cell(figures)} | ${before ? cell(before) : 'no digest'} |`,
      ),
      '',
      LEGEND,
      '',
      ...(isAskingDigest(figures, issues, date) ? questionOf(figures) : []),
      `_The week from Monday ${date}, Manila time. Written once by \`.github/workflows/usage-digest.yml\`, never corrected, and closed when the next week's is out. No number here goes into a public repository._`,
      '',
      `<!-- usage-digest: ${JSON.stringify(figures)} -->`,
      markerOf(digestKey(date), now, 1),
    ].join('\n'),
  };
}
