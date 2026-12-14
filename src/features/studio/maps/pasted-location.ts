import * as z from 'zod/mini';

/**
 * The Philippines, as the database checks a contribution's fixes: a pasted spot outside it is a
 * mistake (a swapped pair, a link to somewhere else), never a place to send the camera.
 */
const PHILIPPINES = { south: 4, north: 22, west: 116, east: 127 } as const;

// Ranges by refine and the answer by union, as the rest of Para's schemas write them: zod's chunk
// is on the public page, and gte, lte or discriminatedUnion would bring more of it there.
const latitudeSchema = z.number().check(z.refine((value) => Math.abs(value) <= 90));
const longitudeSchema = z.number().check(z.refine((value) => Math.abs(value) <= 180));

/**
 * What a pasted text says about where to look: a point in the Philippines, a short link that can't
 * be read without asking Google, a map link with no point in it, or a point outside the box.
 */
export const pastedLocationSchema = z.union([
  z.object({ status: z.literal('found'), point: z.tuple([longitudeSchema, latitudeSchema]) }),
  z.object({ status: z.literal('short-link') }),
  z.object({ status: z.literal('no-point') }),
  z.object({ status: z.literal('outside') }),
]);

export type PastedLocation = z.infer<typeof pastedLocationSchema>;

/** Hosts whose links only say where they go once Google is asked: read offline, they say nothing. */
const SHORT_LINK_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl']);

const NUMBER = String.raw`[-+]?\d{1,3}(?:\.\d+)?`;
/** "14.5988,120.9844" or "14.5988 120.9844", with a degree sign or not: latitude first. */
const PAIR = new RegExp(String.raw`^(${NUMBER})°?\s*(?:,\s*|\s+)(${NUMBER})°?$`);
/** Google's own pin in a place link, "!3d14.5988!4d120.9844": the place, not the view's centre. */
const GOOGLE_PIN = new RegExp(String.raw`!3d(${NUMBER})!4d(${NUMBER})`);
/** The view's centre in a Google link, "@14.5988,120.9844,17z". */
const GOOGLE_VIEW = new RegExp(String.raw`@(${NUMBER}),(${NUMBER})`);
/** OpenStreetMap's view, "#map=17/14.5988/120.9844". */
const OSM_VIEW = new RegExp(String.raw`map=\d{1,2}(?:\.\d+)?/(${NUMBER})/(${NUMBER})`);

interface LatLng {
  lat: number;
  lng: number;
}

const latLng = (lat: string, lng: string): LatLng => ({ lat: Number(lat), lng: Number(lng) });

/** "14.5988,120.9844" from a link's parameter, or null when it is a name or empty. */
function pairOf(text: string | null): LatLng | null {
  const match = text?.trim().match(PAIR);
  return match ? latLng(match[1], match[2]) : null;
}

/** google.com, google.com.ph, google.co.uk, with www. or maps. in front. */
const GOOGLE_HOST = /^(?:www\.|maps\.)?google\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/;

const isGoogleMaps = (url: URL): boolean =>
  GOOGLE_HOST.test(url.hostname) &&
  (url.hostname.startsWith('maps.') || url.pathname.startsWith('/maps'));

/** The point a map link names, or null when it names none. */
function pointInLink(url: URL): LatLng | null {
  const { hostname, searchParams } = url;
  const param = (...names: string[]) =>
    names.map((name) => pairOf(searchParams.get(name))).find((pair) => pair !== null) ?? null;

  if (isGoogleMaps(url)) {
    // Read as written: the pin and the view are never escaped, and a stray "%" would not decode.
    const path = url.pathname;
    const pin = path.match(GOOGLE_PIN);
    if (pin) return latLng(pin[1], pin[2]);
    const view = path.match(GOOGLE_VIEW);
    if (view) return latLng(view[1], view[2]);
    return param('q', 'query', 'll', 'destination', 'center');
  }
  if (hostname === 'openstreetmap.org' || hostname.endsWith('.openstreetmap.org')) {
    const mlat = searchParams.get('mlat');
    const mlon = searchParams.get('mlon');
    if (mlat && mlon) return pairOf(`${mlat},${mlon}`);
    const view = url.hash.match(OSM_VIEW);
    return view ? latLng(view[1], view[2]) : null;
  }
  return param('ll', 'coordinate', 'q');
}

const isMapLink = (url: URL): boolean =>
  isGoogleMaps(url) ||
  url.hostname === 'openstreetmap.org' ||
  url.hostname.endsWith('.openstreetmap.org') ||
  url.hostname === 'maps.apple.com';

/** A "geo:" link's point: "geo:14.5988,120.9844", or Android's "geo:0,0?q=14.5988,120.9844(Name)". */
function pointInGeoLink(text: string): LatLng | null {
  const [path, query = ''] = text.slice('geo:'.length).split('?');
  const asked = new URLSearchParams(query).get('q')?.replace(/\(.*\)$/, '');
  const named = pairOf(asked ?? null);
  if (named) return named;
  return pairOf(path.split(';')[0]);
}

/** Where a pair lands: found in the Philippines, outside it, or no point at all when not one. */
function located(pair: LatLng): PastedLocation {
  const checked = z.object({ lat: latitudeSchema, lng: longitudeSchema }).safeParse(pair);
  if (!checked.success) return { status: 'outside' };
  const { lat, lng } = checked.data;
  const isInside =
    lat >= PHILIPPINES.south &&
    lat <= PHILIPPINES.north &&
    lng >= PHILIPPINES.west &&
    lng <= PHILIPPINES.east;
  return pastedLocationSchema.parse(
    isInside ? { status: 'found', point: [lng, lat] } : { status: 'outside' },
  );
}

/** A text and a URL parse of it, or null when it is not a web link. */
function asWebLink(text: string): URL | null {
  if (!/^https?:\/\//i.test(text)) return null;
  try {
    return new URL(text);
  } catch {
    // Not a link after all: the text is searched as words.
    return null;
  }
}

/**
 * Where a text pasted or typed into the studio's search says to look, worked out on the device
 * with no network call: coordinates, a Google Maps, OpenStreetMap or Apple Maps link, or a "geo:"
 * link. Null when the text is none of these, so it is searched as a name.
 */
export function parsePastedLocation(input: string): PastedLocation | null {
  const text = input.trim();
  if (text.toLowerCase().startsWith('geo:')) {
    const pair = pointInGeoLink(text);
    return pair ? located(pair) : { status: 'no-point' };
  }
  const link = asWebLink(text);
  if (link) {
    if (SHORT_LINK_HOSTS.has(link.hostname)) return { status: 'short-link' };
    if (!isMapLink(link)) return null;
    const pair = pointInLink(link);
    return pair ? located(pair) : { status: 'no-point' };
  }
  // Typed alone, a pair needs a decimal point, so a name of two numbers ("5 6") is searched as words.
  const pair = text.includes('.') ? pairOf(text) : null;
  return pair ? located(pair) : null;
}
