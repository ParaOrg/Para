// What the usage digest may say of a week's counts, as text (docs/adr/0024). A number shows only
// when it rests on enough phones or visits, and a share never gives away a few of them. Pure.

/** A number rests on at least this many phones, or visits for the website. */
export const FLOOR = 20;

export const TOO_FEW = 'too few to show';
const FEW_IN = `under ${FLOOR}`;
const FEW_OUT = `all but ${FEW_IN}`;

const total = (counts) => counts.reduce((sum, count) => sum + (count ?? 0), 0);
const whole = (count) => Math.round(count).toLocaleString('en-US');

/** A share of 1 as a percentage, finer near the ends, where a whole number would say 0% or 100%. */
function percent(share) {
  const value = share * 100;
  if (value >= 2 && value <= 98) return `${Math.round(value)}%`;
  if (value < 0.1) return 'under 0.1%';
  if (value > 99.9) return 'over 99.9%';
  return `${value.toFixed(1)}%`;
}

const perHundred = (share) => (share < 0.01 ? 'under 1' : String(Math.round(share * 100)));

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
 * The digest's figures, by name.
 *
 * @param {{ app: object, website: object }} week What `week` of count-query.mjs reads.
 * @returns {Record<string, string>}
 */
export function figuresOf({ app, website }) {
  const ifApp = (figure) => (app.active_phones >= FLOOR ? figure() : TOO_FEW);
  const ifWebsite = (figure) => (website.opens >= FLOOR ? figure() : TOO_FEW);
  // With one of them held back, the two together would give it away: it is the total less the other.
  const ifBoth = (figure) => ifApp(() => ifWebsite(figure));
  const both = (name) => app[name] + website[name];

  const firstDays = total(Object.values(app.firstDay));
  const ifFirstDays = (figure) => (firstDays >= FLOOR ? figure() : TOO_FEW);
  const mapLoads = total([app, website].flatMap(({ mapLoad }) => Object.values(mapLoad)));
  const loadedIn = (...sizes) =>
    shareOf(
      total([app, website].flatMap(({ mapLoad }) => sizes.map((size) => mapLoad[size]))),
      mapLoads,
    );

  return {
    trips: ifBoth(() => whole(both('trips'))),
    tripsApp: ifApp(() => whole(app.trips)),
    tripsWebsite: ifWebsite(() => whole(website.trips)),
    tripsShort: ifBoth(() => shareOf(both('trips_short'), both('trips') + both('trips_short'))),
    firstUse: ifFirstDays(() =>
      shareOf(total([app.firstDay.trip, app.firstDay.routes]), firstDays),
    ),
    firstUseTrip: ifFirstDays(() => shareOf(total([app.firstDay.trip]), firstDays)),
    tripsPerPhone: ifApp(() => (app.trips / app.active_phones).toFixed(1)),
    activePhones: ifApp(() => whole(app.active_phones)),
    searchesNoneApp: ifApp(() => shareOf(app.searches_none, app.searches)),
    searchesNoneWebsite: ifWebsite(() => shareOf(website.searches_none, website.searches)),
    nearEmpty: ifBoth(() => shareOf(both('near_empty'), both('opens'), perHundred)),
    mapFast: ifBoth(() => loadedIn('2', '4')),
    mapSlow: ifBoth(() => loadedIn('15', '30', 'none')),
    offline: ifApp(() => shareOf(app.opens_offline, app.opens)),
    stale: ifApp(() => shareOf(app.stale_days, app.notes)),
    refused: ifApp(() => shareOf(app.refused_days, app.notes)),
  };
}
