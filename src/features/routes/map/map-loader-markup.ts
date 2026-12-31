import { MAP_LOADER_FAILURE_ID, MAP_LOADER_ID } from './page-loader';

/** The drawing itself, from its <svg> on: the note above it is for its readers. */
const drawingOf = (jeepney: string): string => jeepney.slice(jeepney.indexOf('<svg')).trim();

/** The line of words under the jeepney, with the slow ones that take its place at 8 s. */
const lineOf = (words: string): string =>
  `<p class="map-loader-line" role="status"><span class="map-loader-loading">${words}</span><span class="map-loader-slow">Still loading — your connection seems slow</span></p>`;

/**
 * The map's loader as HTML, around `jeepney` (jeepney.svg, its drawing, from its <svg> on: the note
 * above it is for its readers): the jeepney over one line of words, and the failure's words,
 * which map-loader.css shows in the line's place when nothing could load. Option A of the design (Figma 5158:2708): words, no percentage, no steps.
 *
 * The public map's index.html draws it from its first paint, before any of the app's script
 * (scripts/node/vite-plugins/map-loader.ts). MapView marks its state and takes it away (page-loader.ts).
 *
 * The line holds both its words, and map-loader.css shows the slow ones in its place at 8 s by its
 * own clock, so they come even while the app's script is still on its way; MapView's `slow` marks
 * the same. The line is a polite status region, so the slow words are read out once; the failure
 * is an alert, and its heading and line describe Try again. The words are the design's own.
 */
export function mapLoaderMarkup(jeepney: string): string {
  return `<div id="${MAP_LOADER_ID}">
  <div class="map-loader-box">
    ${drawingOf(jeepney)}
    ${lineOf('Loading the map…')}
    <div id="${MAP_LOADER_FAILURE_ID}" class="map-loader-failure" role="alert">
      <div class="map-loader-error">
        <h2>The map couldn’t load</h2>
        <p>Check your connection, then try again.</p>
      </div>
      <div class="map-loader-offline">
        <h2>You’re offline</h2>
        <p>Para needs the internet the first time it opens. Connect to mobile data or Wi‑Fi, then try again.</p>
      </div>
    </div>
    <div class="map-loader-actions"></div>
  </div>
</div>`;
}

/**
 * The same loader for a page that opens on more than a map: the contributor page's, whose first
 * screen may be its sign-in, so its line says "Loading…". It has no failure of its own, since the
 * page's first screen, or its error screen, takes it away (features/contribute/opening-loader.ts,
 * which finds it by the attribute).
 */
export function openingLoaderMarkup(jeepney: string): string {
  return `<div id="${MAP_LOADER_ID}" data-opening-loader>
  <div class="map-loader-box">
    ${drawingOf(jeepney)}
    ${lineOf('Loading…')}
  </div>
</div>`;
}
