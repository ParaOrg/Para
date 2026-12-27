/**
 * The top of something fixed just under the Studio bar, the OSM routes page: the bar is 48 tall
 * on a phone and 56 where it takes its computer layout (Figma 66:6527 and 66:4930), under the
 * phone's status bar. The bar spans the window, so its own container breakpoint (`@bar-wide`,
 * StudioTopBar) and this viewport one (`bar-wide`, global.css) fall at the same width. A whole
 * class string, for Tailwind to find.
 */
export const UNDER_STUDIO_BAR =
  'top-[calc(3rem+env(safe-area-inset-top))] bar-wide:top-[calc(3.5rem+env(safe-area-inset-top))]';
