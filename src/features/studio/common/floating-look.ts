/**
 * Where a panel floats over the map's left (the studio's Figma, D1 and J1): 16 under the bar and in
 * from the edge on a computer, 12 on a tablet; as tall as it needs.
 */
export const FLOATING =
  'absolute top-[calc(3.75rem+env(safe-area-inset-top))] left-3 z-10 flex w-(--draw-panel-width) bar-wide:top-[calc(4.25rem+env(safe-area-inset-top))] lg:top-[calc(4.5rem+env(safe-area-inset-top))] lg:left-4 ' +
  'max-h-[calc(100%-4.5rem-env(safe-area-inset-top)-max(0.75rem,env(safe-area-inset-bottom)))] lg:max-h-[calc(100%-5.5rem-env(safe-area-inset-top))]';

/** Folded away: its tab alone is left, at the map's edge. */
export const FLOATING_AWAY = 'left-0! w-0!';
