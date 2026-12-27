import { useCallback, useEffect, useRef, useState } from 'react';

import type { WayPoint } from './along-the-way';

/** How long a mouse rests on a place before its card opens, so passing over one opens none. */
const REST_MS = 150;

/** What points at a place: a mouse resting on it opens its card, the keyboard's focus only lights it. */
export type PointedBy = 'mouse' | 'focus';

interface Opened {
  key: string;
  isByKeyboard: boolean;
  openings: number;
}

/**
 * The place along an opened recording that is pointed at, on its strip or on the map, and the one
 * whose card is open. A card stays once it is not pointed at, so that what is in it can be reached,
 * until another opens or it is closed.
 */
export function usePointedPlace(way: readonly WayPoint[]) {
  const [pointedKey, setPointedKey] = useState<string | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const resting = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(resting.current), []);

  const open = useCallback((key: string, isByKeyboard = false) => {
    window.clearTimeout(resting.current);
    setOpened((was) => ({ key, isByKeyboard, openings: (was?.openings ?? 0) + 1 }));
  }, []);
  const point = useCallback(
    (key: string | null, by: PointedBy) => {
      window.clearTimeout(resting.current);
      setPointedKey(key);
      if (key !== null && by === 'mouse')
        resting.current = window.setTimeout(() => open(key), REST_MS);
    },
    [open],
  );
  const close = useCallback(() => {
    window.clearTimeout(resting.current);
    setOpened(null);
  }, []);

  // A recording read again, or no longer available, may no longer have what was pointed at.
  const find = (key: string | null) => way.find((place) => place.key === key) ?? null;
  const openPlace = find(opened?.key ?? null);
  return {
    lit: find(pointedKey) ?? openPlace,
    openPlace,
    /** Counts the cards opened, the same place's again too; 0 with none open. */
    openings: openPlace && opened ? opened.openings : 0,
    /** The open card was asked for with the keyboard, and takes the focus. */
    isByKeyboard: opened?.isByKeyboard ?? false,
    point,
    open,
    close,
  };
}
