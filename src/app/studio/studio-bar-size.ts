/**
 * The top of something fixed just under the Studio bar, the OSM routes page: the bar is 52 tall
 * on a phone and 56 where it takes its computer layout (Figma 5246:3031 and 5245:2813), under the
 * phone's status bar. The bar spans the window, so its own container breakpoint (`@bar-wide`,
 * StudioTopBar) and this viewport one (`bar-wide`, global.css) fall at the same width. A whole
 * class string, for Tailwind to find.
 */
export const UNDER_STUDIO_BAR =
  'top-[calc(3.25rem+env(safe-area-inset-top))] bar-wide:top-[calc(3.5rem+env(safe-area-inset-top))]';
