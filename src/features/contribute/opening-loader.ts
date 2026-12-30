/** Marks the loader contribute/index.html draws (openingLoaderMarkup, map-loader-markup.ts). */
export const OPENING_LOADER_ATTR = 'data-opening-loader';

/** Takes the page's opening loader away: its first screen is up, or it failed. */
export function takeOpeningLoaderAway(): void {
  document.querySelector(`[${OPENING_LOADER_ATTR}]`)?.remove();
}
