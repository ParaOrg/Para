import type { ReactNode } from 'react';

/** How a stretch of the line is drawn: ridden solid, walked dashed, or not known, over either. */
export type StretchLook = 'ride' | 'walk' | 'gap';

/** A stretch along the strip's line, `from` to `to` as shares of the whole, 0 to 1. */
export interface StripStretch {
  key: string;
  from: number;
  to: number;
  look: StretchLook;
  /** What it says over the line; empty for a stretch that says nothing. */
  label: string;
}

/** Something standing at one place on the strip's line. */
export interface PlainMark {
  key: string;
  /** Where along the line, from 0 to 1. */
  at: number;
  /** A pin stands on the line with its name under it; a pill over it, its name in it. */
  kind: 'pin' | 'pill';
  icon: ReactNode;
  name: string;
}

/** A mark that is a button, and says where it is under its name. */
export interface StripMark extends PlainMark {
  /** Under a pin's name; empty for none. */
  detail: string;
  /** What a screen reader hears, whole. */
  label: string;
}
