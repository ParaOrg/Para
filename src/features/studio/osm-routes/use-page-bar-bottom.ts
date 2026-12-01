import { useSyncExternalStore } from 'react';

/** The mark the page's top bar wears (osm-page-bar.tsx), so what lies under it finds its edge. */
export const PAGE_BAR_MARK = { 'data-osm-page-bar': '' } as const;

const PAGE_BAR_SELECTOR = '[data-osm-page-bar]';

/** The bar's height, h-14: where its edge is before it is measured. */
const PAGE_BAR_PX = 56;

function subscribe(onChange: () => void): () => void {
  // Capture: the page scrolls in its own box, whose scroll does not bubble to the window.
  window.addEventListener('scroll', onChange, true);
  window.addEventListener('resize', onChange);
  return () => {
    window.removeEventListener('scroll', onChange, true);
    window.removeEventListener('resize', onChange);
  };
}

function barBottom(): number {
  const bar = document.querySelector(PAGE_BAR_SELECTOR);
  return bar ? Math.max(0, Math.round(bar.getBoundingClientRect().bottom)) : PAGE_BAR_PX;
}

/** Where the page's top bar ends on screen, in pixels: 0 once the page has scrolled it away. */
export function usePageBarBottom(): number {
  return useSyncExternalStore(subscribe, barBottom, () => PAGE_BAR_PX);
}
