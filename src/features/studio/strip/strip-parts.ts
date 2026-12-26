import type { ReactNode } from 'react';

/** How a stretch of the line is drawn: ridden, walked, not known, or left out of what is taken. */
export type StretchLook = 'ride' | 'walk' | 'gap' | 'left-out';

/** A stretch along the strip's line, `from` to `to` as shares of the whole, 0 to 1. */
export interface StripStretch {
  key: string;
  from: number;
  to: number;
  look: StretchLook;
  /** What it says over the line, whole; empty for a stretch that says nothing. */
  label: string;
  /** What it says where there is no room for the whole of it. */
  short: string;
}

/** Something standing at one place on the strip's line. */
export interface PlainMark {
  key: string;
  /** Where along the line, from 0 to 1. */
  at: number;
  /** Its disc, filling what it sits in. */
  icon: ReactNode;
}

/** A mark that is a button, with its name under it where there is room. */
export interface StripMark extends PlainMark {
  name: string;
  /** Under the name: when. */
  detail: string;
  /** What a screen reader hears, whole. */
  label: string;
}
