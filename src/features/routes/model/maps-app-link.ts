import type { LngLat } from '@/shared/utils/geo';

/** Where a commuter opens the walk: Android and iPhone have their own maps app, a computer has the web. */
export type MapsPlatform = 'android' | 'ios' | 'desktop';

/** The platform a browser's user agent names. An iPad that says it is a Mac reads as a computer. */
export function mapsPlatformOf(userAgent: string): MapsPlatform {
  if (/android/i.test(userAgent)) return 'android';
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  return 'desktop';
}

const coord = ([lng, lat]: LngLat): string => `${lat.toFixed(6)},${lng.toFixed(6)}`;

/** A name for a `geo:` label: brackets end the label, so they are encoded too. */
const labelOf = (name: string): string =>
  encodeURIComponent(name).replace(/\(/g, '%28').replace(/\)/g, '%29');

/**
 * A link that hands a walk to the phone's own maps app for a real path (go-here ticket 05, question
 * 4). Android's `geo:` link names one place, so it opens the end, and the commuter's app routes from
 * where they are. iPhone's `maps://` takes both ends. A computer gets openstreetmap.org's walking
 * directions. None of them is a Google link, and no router runs in Para.
 */
export function mapsAppLink(
  platform: MapsPlatform,
  from: LngLat,
  to: LngLat,
  toName?: string,
): string {
  if (platform === 'android') {
    const label = toName ? `(${labelOf(toName)})` : '';
    return `geo:${coord(to)}?q=${coord(to)}${label}`;
  }
  if (platform === 'ios') {
    return `maps://?saddr=${coord(from)}&daddr=${coord(to)}&dirflg=w`;
  }
  const route = encodeURIComponent(`${coord(from)};${coord(to)}`);
  return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=${route}`;
}
