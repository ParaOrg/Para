import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

import { useMedia } from '../contributors/use-media';

/** The screen a panel floats on, and so can be folded away: a phone's sheet is pulled down. */
const HAS_ROOM = '(width >= 40rem)';

interface Fold {
  isFolded: boolean;
  /** How far down the map, or down its own frame (`data-fold-host`), the tab stood when folded. */
  topPx: number;
  /** The tab, on the panel or, folded, at the map's edge. */
  tabRef: RefObject<HTMLButtonElement | null>;
  fold: () => void;
  unfold: () => void;
}

/**
 * Whether a panel over the map is folded away, its tab keeping its height and the focus. Folded for
 * the `step` it is at alone: a panel gone on to another step has something new to show.
 */
export function useFold(step = 'only'): Fold {
  const hasRoom = useMedia(HAS_ROOM);
  const [awayAt, setAwayAt] = useState<string | null>(null);
  const [topPx, setTopPx] = useState(0);
  const tabRef = useRef<HTMLButtonElement>(null);
  const isFolded = awayAt === step && hasRoom;
  // The tab pressed goes with the panel, or comes back on it: the one in its place takes the focus.
  const wasFolded = useRef(isFolded);
  useLayoutEffect(() => {
    if (wasFolded.current === isFolded) return;
    wasFolded.current = isFolded;
    tabRef.current?.focus({ preventScroll: true });
  }, [isFolded]);

  return {
    isFolded,
    topPx,
    tabRef,
    fold: () => {
      const tab = tabRef.current?.getBoundingClientRect();
      const host = tabRef.current
        ?.closest('[data-fold-host], [data-dock-host]')
        ?.getBoundingClientRect();
      if (tab) setTopPx(tab.top - (host?.top ?? 0));
      setAwayAt(step);
    },
    unfold: () => setAwayAt(null),
  };
}
