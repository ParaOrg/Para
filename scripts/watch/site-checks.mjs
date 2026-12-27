// The watch's checks of the site's addresses: para.ph itself, the addresses that lead to it, and
// the map file at the old address. Each returns { ok, answer }, as checks.mjs's do, and takes
// `fetch` as an argument so the unit checks can fake it.

export const SITE = 'https://para.ph';
// Each of these answers redirects, followed hop by hop, that must end on the site's Coming soon.
export const LEADS_TO_SITE = [
  'https://www.para.ph',
  'https://para-commute.org',
  'https://www.para-commute.org',
];
// Android apps released before the move read the published map here, and need it served with no
// redirect for as long as the old domain is kept.
export const OLD_SITE = 'https://www.para-commute.org';
// More than any real chain needs (para-commute.org, then www, then para.ph is two): a redirect
// loop ends here instead of running on.
const MAX_HOPS = 4;

// The production site answers / with Coming soon in the map's place (workers/site/src/coming-soon.ts,
// public/coming-soon/index.html); only a Preview shows the map. The map's page there is a failure:
// the map is on show before it is out.
const COMING_SOON_MARKER = '<title>Para is coming soon</title>';
const APP_PAGE_MARKER = '<div id="root">';

const isRedirect = (status) => status >= 300 && status <= 399;

/** Why the page at `url` is not Coming soon, or null when it is. */
function notComingSoon(url, status, html) {
  if (status !== 200) return `${url} answered ${status}`;
  if (html.includes(APP_PAGE_MARKER)) return `${url} shows the map's page, not Coming soon`;
  if (!html.includes(COMING_SOON_MARKER)) {
    return `${url} answered 200 without Coming soon: ${html.slice(0, 200)}`;
  }
  return null;
}

/** The site answers its own / with 200 and Coming soon, with no redirect. */
export async function checkSite(fetchImpl, site = SITE) {
  const url = `${site}/`;
  const page = await fetchImpl(url, { redirect: 'manual' });
  const problem = notComingSoon(url, page.status, await page.text());
  return problem
    ? { ok: false, answer: problem }
    : { ok: true, answer: `${url} 200 (Coming soon)` };
}

/**
 * `from`'s / leads to the site's / by redirects alone. Each hop is followed by hand, so a chain of
 * two (the bare domain through www) passes as well as one, and the end must be the site's own
 * address showing Coming soon: a redirect to anywhere else fails, however it is spelled.
 */
export async function checkLeadsToSite(fetchImpl, from, site = SITE) {
  const target = `${site}/`;
  const hops = [];
  let url = `${from}/`;
  for (let hop = 0; hop <= MAX_HOPS; hop += 1) {
    const response = await fetchImpl(url, { redirect: 'manual' });
    if (!isRedirect(response.status)) {
      const chain = hops.length > 0 ? `${from}/ ${hops.join(', ')}` : `${from}/`;
      if (hops.length === 0) {
        await response.body?.cancel();
        return { ok: false, answer: `${chain} answered ${response.status}, not a redirect` };
      }
      if (url !== target) {
        await response.body?.cancel();
        return { ok: false, answer: `${chain} ends at ${url}, not ${target}` };
      }
      const problem = notComingSoon(url, response.status, await response.text());
      if (problem) return { ok: false, answer: `${chain}; ${problem}` };
      return { ok: true, answer: `${chain}; 200 (Coming soon)` };
    }
    await response.body?.cancel();
    const location = response.headers.get('location') ?? '';
    if (!location || !URL.canParse(location, url)) {
      return { ok: false, answer: `${url} answered ${response.status} with no usable Location` };
    }
    url = new URL(location, url).href;
    hops.push(`${response.status} to ${url}`);
  }
  return {
    ok: false,
    answer: `${from}/ redirects more than ${MAX_HOPS} times: ${hops.join(', ')}`,
  };
}

/** Every address in `origins` leads to the site; the answer has one line for each. */
export async function checkAllLeadToSite(fetchImpl, origins = LEADS_TO_SITE, site = SITE) {
  const outcomes = [];
  for (const from of origins) outcomes.push(await checkLeadsToSite(fetchImpl, from, site));
  return {
    ok: outcomes.every((outcome) => outcome.ok),
    answer: outcomes.map((outcome) => outcome.answer).join('\n'),
  };
}

/**
 * The published map's index answers 200 with no redirect, parses, and carries a published_at.
 * A redirect fails even where it would end at the file: the old Android apps read the old address
 * and must find the file there.
 */
export async function checkPublishedMap(fetchImpl, site = SITE) {
  const url = `${site}/data/index.v6.json`;
  const response = await fetchImpl(url, { redirect: 'manual' });
  if (isRedirect(response.status)) {
    await response.body?.cancel();
    const location = response.headers.get('location') ?? 'nowhere';
    return { ok: false, answer: `${url} answered ${response.status} to ${location}, not the file` };
  }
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
