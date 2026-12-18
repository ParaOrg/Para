// The watch's checks. Each returns { ok, answer }: `answer` says what came back, for the
// issue. They take `fetch` and the time as arguments so the unit checks can fake both.

export const SITE = 'https://www.para-commute.org';
export const BARE_DOMAIN = 'https://para-commute.org';
export const TILES = 'https://tiles.para-commute.org';
// Manila at zoom 10, about 130 KB: a tile the build always holds, cached at the edge.
export const TILE_PATH = '/10/856/470.pbf';
export const STYLE_PATH = '/styles/positron';

// The index's published_at moves only when the map's content does, so a quiet week is
// normal; the publish's own runs say whether the map is being kept up to date.
export const PUBLISH_MAX_AGE_DAYS = 1.5;
export const BACKUP_MAX_AGE_DAYS = 8;
export const TILES_BUILD_MAX_AGE_DAYS = 35;
// A publish reaches the live site when Cloudflare has built and deployed main, minutes after
// the push. Two hours behind is a build that failed, or never started.
export const DEPLOY_MAX_LAG_HOURS = 2;
// The watch is asked for every 15 minutes: over 45 is two runs in a row late or dropped.
export const WATCH_MAX_GAP_MINUTES = 45;

const TRIES = 3;
const TRY_GAP_MS = 20_000;

/** Runs a check up to three times, 20 seconds apart, and keeps the first pass or the last failure. */
export async function withRetries(
  check,
  { tries = TRIES, gapMs = TRY_GAP_MS, sleep = defaultSleep } = {},
) {
  let outcome = { ok: false, answer: 'not run' };
  for (let attempt = 1; attempt <= tries; attempt += 1) {
    try {
      outcome = await check();
    } catch (error) {
      outcome = { ok: false, answer: error instanceof Error ? error.message : String(error) };
    }
    if (outcome.ok) return outcome;
    if (attempt < tries) await sleep(gapMs);
  }
  return outcome;
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// The production site answers / with Coming soon in the map's place (workers/site/src/coming-soon.ts,
// public/coming-soon/index.html); only a Preview shows the map. The map's page there is a failure:
// the map is on show before it is out.
const COMING_SOON_MARKER = '<title>Para is coming soon</title>';
const APP_PAGE_MARKER = '<div id="root">';

/** The site answers 200 with Coming soon, and the bare domain redirects to it. */
export async function checkSite(fetchImpl, site = SITE, bareDomain = BARE_DOMAIN) {
  const page = await fetchImpl(`${site}/`, { redirect: 'manual' });
  const html = await page.text();
  if (page.status !== 200) return { ok: false, answer: `${site}/ answered ${page.status}` };
  if (html.includes(APP_PAGE_MARKER)) {
    return { ok: false, answer: `${site}/ shows the map's page, not Coming soon` };
  }
  if (!html.includes(COMING_SOON_MARKER)) {
    return {
      ok: false,
      answer: `${site}/ answered 200 without Coming soon: ${html.slice(0, 200)}`,
    };
  }
  const bare = await fetchImpl(`${bareDomain}/`, { redirect: 'manual' });
  await bare.body?.cancel();
  const location = bare.headers.get('location') ?? '';
  // The whole origin, not a prefix: a redirect elsewhere is not the site.
  const target = URL.canParse(location) ? new URL(location).origin : null;
  if (bare.status < 300 || bare.status > 399 || target !== new URL(site).origin) {
    return {
      ok: false,
      answer: `${bareDomain}/ answered ${bare.status}${location ? ` to ${location}` : ''}, not a redirect to ${site}`,
    };
  }
  return {
    ok: true,
    answer: `${site}/ 200 (Coming soon), ${bareDomain}/ ${bare.status} to ${location}`,
  };
}

/** The published map's index answers 200, parses, and carries a published_at. */
export async function checkPublishedMap(fetchImpl, site = SITE) {
  const url = `${site}/data/index.v6.json`;
  const response = await fetchImpl(url);
  const text = await response.text();
  if (response.status !== 200) return { ok: false, answer: `${url} answered ${response.status}` };
  let publishedAt;
  try {
    publishedAt = JSON.parse(text).published_at;
  } catch {
    return { ok: false, answer: `${url} is not JSON: ${text.slice(0, 200)}` };
  }
  if (!Number.isFinite(Date.parse(publishedAt))) {
    return { ok: false, answer: `${url} has no readable published_at (${publishedAt})` };
  }
  return { ok: true, answer: `${url} 200, published_at ${publishedAt}` };
}

/**
 * The live map is the one on main. The nightly publish ends at its push to main; the deploy is
 * Cloudflare's build, and when that fails the publish and every other check stay green while
 * commuters keep yesterday's map. `github.publishedMapOnMain()` answers main's index's
 * `publishedAt` and when main last took a commit to it (`committedAt`). Either side out of
 * reach is not a failed deploy: there is nothing to compare, and other checks say so.
 */
export async function checkDeployedMap(fetchImpl, github, now, site = SITE) {
  let main;
  try {
    main = await github.publishedMapOnMain();
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error);
    return { ok: true, answer: `main's map could not be read, so nothing was compared: ${why}` };
  }
  const url = `${site}/data/index.v6.json`;
  let live;
  try {
    const response = await fetchImpl(url);
    live = response.status === 200 ? JSON.parse(await response.text()).published_at : undefined;
  } catch {
    live = undefined;
  }
  if (typeof live !== 'string') {
    return {
      ok: true,
      answer: `The live map could not be read at ${url}, so nothing was compared`,
    };
  }
  if (live === main.publishedAt)
    return { ok: true, answer: `The live map is the map on main, published ${live}` };
  const lagMinutes = (Date.parse(now) - Date.parse(main.committedAt)) / 60_000;
  if (lagMinutes < DEPLOY_MAX_LAG_HOURS * 60) {
    return {
      ok: true,
      answer: `main took a new map ${Math.round(lagMinutes)} minutes ago; the live site has ${DEPLOY_MAX_LAG_HOURS} hours to show it`,
    };
  }
  return {
    ok: false,
    answer: `The live map is the one published ${live}; main has had the one published ${main.publishedAt} for ${(lagMinutes / 60).toFixed(1)} hours`,
  };
}

/**
 * A check that one style, then one tile, answer 200 from the tiles Worker. The tile is
 * fetched at most once per check however often it is retried, and only once the style
 * passes, so a broken Worker costs the tile budget one request per run, not three.
 */
export function tilesCheck(fetchImpl, tiles = TILES) {
  let tileAnswer;
  return async () => {
    const style = await fetchImpl(`${tiles}${STYLE_PATH}`);
    await style.body?.cancel();
    const styleLine = `${tiles}${STYLE_PATH} ${style.status}`;
    if (style.status !== 200) return { ok: false, answer: styleLine };
    if (!tileAnswer) {
      const tile = await fetchImpl(`${tiles}${TILE_PATH}`);
      await tile.body?.cancel();
      tileAnswer = { ok: tile.status === 200, line: `${tiles}${TILE_PATH} ${tile.status}` };
    }
    return { ok: tileAnswer.ok, answer: `${styleLine}\n${tileAnswer.line}` };
  };
}

/** The newest successful run among `runs` (GitHub's, newest first) counts, if young enough. */
export function checkLastSuccess(runs, events, maxAgeDays, now) {
  const last = runs.find((run) => run.conclusion === 'success' && events.includes(run.event));
  if (!last) return { ok: false, answer: `No successful ${events.join(' or ')} run found` };
  const ageDays =
    (Date.parse(now) - Date.parse(last.run_started_at ?? last.created_at)) / 86_400_000;
  const answer = `Last success ${ageDays.toFixed(1)} days ago: ${last.html_url}`;
  return { ok: ageDays < maxAgeDays, answer };
}

/**
 * How long ago the watch itself last ran. GitHub runs a schedule late, or drops it, and then
 * none of the checks above is being made. `runs` are the watch's own successful runs, newest
 * first; a pull request's dry run is not one.
 */
export function checkWatchGap(runs, now, maxGapMinutes = WATCH_MAX_GAP_MINUTES) {
  const last = runs.find((run) => run.event !== 'pull_request');
  if (!last) return { ok: true, answer: 'No earlier run of the watch to measure from' };
  const minutes = (Date.parse(now) - Date.parse(last.run_started_at ?? last.created_at)) / 60_000;
  const ago =
    minutes < 120 ? `${Math.round(minutes)} minutes` : `${(minutes / 60).toFixed(1)} hours`;
  return {
    ok: minutes <= maxGapMinutes,
    answer: `The watch last ran ${ago} ago: ${last.html_url}`,
  };
}

/** True when the newest finished run not made for a pull request succeeded. */
export function lastRunSucceeded(runs) {
  const last = runs.find((run) => run.event !== 'pull_request');
  return last?.conclusion === 'success';
}
