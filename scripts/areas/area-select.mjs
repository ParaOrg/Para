// Which OpenStreetMap boundaries become searchable areas, and what each one is: the rules
// areas.mjs applies to every exported feature, kept apart so they read as a list.

/** OSM's admin_level for the Philippines' cities and municipalities, and for barangays. */
export const CITY_LEVEL = '6';
export const BARANGAY_LEVEL = '10';

const CITY_WORDS = /city/i;
const MUNICIPALITY_WORDS = /municipality|town/i;

/**
 * Whether a city or municipality's tags say which it is: border_type, admin_type:PH, place, or an
 * official name that starts "City of" or "Municipality of". Null when none says.
 */
export function cityOrMunicipality(tags) {
  const said = [tags.border_type, tags['admin_type:PH'], tags.place].filter(Boolean).join(' ');
  if (CITY_WORDS.test(said) || /^city of /i.test(tags.official_name ?? '')) return 'city';
  if (MUNICIPALITY_WORDS.test(said) || /^municipality of /i.test(tags.official_name ?? '')) {
    return 'municipality';
  }
  return null;
}

/**
 * The area kind of a feature's tags, or null when it is not one Para lists. A city or
 * municipality whose tags do not say is called a municipality, and areas.mjs names each one in
 * its log, so it can be fixed in OSM itself.
 */
export function areaKindOf(tags) {
  if (tags.boundary !== 'administrative' || !tags.name) return null;
  if (tags.admin_level === BARANGAY_LEVEL) return 'barangay';
  if (tags.admin_level === CITY_LEVEL) return cityOrMunicipality(tags) ?? 'municipality';
  return null;
}

/** Whether [lng, lat] lies in the panning box `{ west, south, east, north }`. */
export const isInBox = ([lng, lat], box) =>
  lng >= box.west && lng <= box.east && lat >= box.south && lat <= box.north;

/** The width a fitted area spans on a phone, in CSS pixels, padding left out. */
const FIT_PIXELS = 360;
/** How many zoom steps past the fit the outline should still look exact: each halves a pixel. */
const ZOOM_STEPS_PAST_FIT = 2;
/** A city's outline is never simplified past this: about a street's width. */
const MOST_TOLERANCE_M = 10;

/**
 * The tolerance an outline is simplified to, in metres: one pixel after zooming in two steps
 * from the fit (the map fitted to the area's longest side across a phone), never coarser than
 * MOST_TOLERANCE_M. A small barangay gets well under a metre, so only the rounding touches it.
 */
export function toleranceFor([west, south, east, north]) {
  const cosLat = Math.cos((((south + north) / 2) * Math.PI) / 180);
  const longestM = Math.max((east - west) * 111_320 * cosLat, (north - south) * 110_574);
  return Math.min(MOST_TOLERANCE_M, longestM / FIT_PIXELS / 2 ** ZOOM_STEPS_PAST_FIT);
}
