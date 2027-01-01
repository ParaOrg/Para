// What the usage digest may say of a week's counts, as text (docs/adr/0024). A number shows only
// when it rests on enough phones or visits, and a share never gives away a few of them. Pure.

/** A number rests on at least this many phones, or visits for the website. */
export const FLOOR = 20;

export const TOO_FEW = 'too few to show';
const FEW_IN = `under ${FLOOR}`;
const FEW_OUT = `all but ${FEW_IN}`;

const total = (counts) => counts.reduce((sum, count) => sum + (count ?? 0), 0);
const whole = (count) => Math.round(count).toLocaleString('en-US');
const countOf = (count) => (count < FLOOR ? FEW_IN : whole(count));

/** Which notes the lines that add the app and the website up are about. */
const BOTH = 'app and website';
const APP_ONLY = 'app only';
const WEBSITE_ONLY = 'website only';

function addedUpOf(hasApp, hasWebsite) {
  if (hasApp === hasWebsite) return BOTH;
  return hasApp ? APP_ONLY : WEBSITE_ONLY;
}

/** Whether the figures show the share of trips closed early with the app's trips in it. */
export const hasAppShortShare = (figures) =>
  isShare(figures?.tripsShort) && figures.addedUp !== WEBSITE_ONLY;

/** Whether the lines that add up are about one of the two alone. */
export const isOneOnly = (addedUp) => addedUp === APP_ONLY || addedUp === WEBSITE_ONLY;

/** A share of 1 as a percentage, finer near the ends, where a whole number would say 0% or 100%. */
function percent(share) {
  const value = share * 100;
  if (value >= 2 && value <= 98) return `${Math.round(value)}%`;
  if (value < 0.1) return 'under 0.1%';
  if (value > 99.9) return 'over 99.9%';
  return `${value.toFixed(1)}%`;
}

function perHundred(share) {
  if (share < 0.01) return 'under 1';
  return share > 0.99 ? 'over 99' : String(Math.round(share * 100));
}

/** `part` of `all`, in words where either side of the share is only a few. */
function shareOf(part, all, format = percent) {
  if (all === 0) return 'none';
  if (part < FLOOR) return FEW_IN;
  if (all - part < FLOOR) return FEW_OUT;
  return format(part / all);
}

/** Whether a figure shows a share, and not words in the place of one. */
export const isShare = (figure) => /\d%$/.test(figure);

/**
 * The second of two shares shown side by side, held back when `between`, the group that is in one
 * and not the other, is only a few: the two would give it away.
 */
const shareBeside = (figure, between) => (isShare(figure) && between < FLOOR ? TOO_FEW : figure);

/**
 * The digest's figures, by name.
 *
 * @param {{ app: object, website: object }} week What `week` of count-query.mjs reads.
 * @returns {Record<string, string>}
 */
export function figuresOf({ app, website }) {
  const hasApp = app.active_phones >= FLOOR;
  const hasWebsite = website.opens >= FLOOR;
  const ifApp = (figure) => (hasApp ? figure() : TOO_FEW);
  const ifWebsite = (figure) => (hasWebsite ? figure() : TOO_FEW);

  const firstDays = total(Object.values(app.firstDay));
  const ifFirstDays = (figure) => (firstDays >= FLOOR ? figure() : TOO_FEW);

  // With one of them held back, the two together would give it away: it is the total less the other.
  // So the lines that add the two are about the other alone, and say so.
  const shown = [...(hasApp ? [app] : []), ...(hasWebsite ? [website] : [])];
  const ifAny = (figure) => (shown.length > 0 ? figure() : TOO_FEW);
  const sum = (name) => total(shown.map((source) => source[name]));
  const loadsOf = (...sizes) =>
    total(shown.flatMap(({ mapLoad }) => sizes.map((size) => mapLoad[size])));
  const mapLoads = total(shown.flatMap(({ mapLoad }) => Object.values(mapLoad)));

  const hasAppTrips = hasApp && app.trips >= FLOOR;
  const hasWebsiteTrips = hasWebsite && website.trips >= FLOOR;

  return {
    trips: hasAppTrips && hasWebsiteTrips ? whole(app.trips + website.trips) : TOO_FEW,
    tripsApp: ifApp(() => countOf(app.trips)),
    tripsWebsite: ifWebsite(() => countOf(website.trips)),
    addedUp: addedUpOf(hasApp, hasWebsite),
    // Never "none", which would say that the trips, "under 20" in their own line, are 0.
    tripsShort: ifAny(() =>
      shareOf(sum('trips_short'), Math.max(1, sum('trips') + sum('trips_short'))),
    ),
    firstUse: ifFirstDays(() =>
      shareOf(total([app.firstDay.trip, app.firstDay.routes]), firstDays),
    ),
    firstUseTrip: ifFirstDays(() =>
      shareBeside(shareOf(total([app.firstDay.trip]), firstDays), total([app.firstDay.routes])),
    ),
    // Times the phones beside it, it is the app's trips.
    tripsPerPhone: hasAppTrips ? (app.trips / app.active_phones).toFixed(1) : TOO_FEW,
    activePhones: ifApp(() => whole(app.active_phones)),
    searchesNoneApp: ifApp(() => shareOf(app.searches_none, app.searches)),
    searchesNoneWebsite: ifWebsite(() => shareOf(website.searches_none, website.searches)),
    nearEmpty: ifAny(() => shareOf(sum('near_empty'), sum('opens'), perHundred)),
    mapFast: ifAny(() => shareOf(loadsOf('2', '4'), mapLoads)),
    mapSlow: ifAny(() => shareBeside(shareOf(loadsOf('15', '30', 'none'), mapLoads), loadsOf('8'))),
    offline: ifApp(() => shareOf(app.opens_offline, app.opens)),
    stale: ifApp(() => shareOf(app.stale_days, app.notes)),
    refused: ifApp(() => shareOf(app.refused_days, app.notes)),
  };
}
