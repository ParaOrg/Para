import type { ReactNode } from 'react';

import { NAVIGATION_PATH } from '@/shared/ui/navigation-path';

/*
 * The signs of the studio's map tools and messages that no shared icon draws, by hand on a grid of
 * 20 with a 1.67 line, the weight of the ones beside them. Each fills what it sits in.
 */

function Sign({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.67}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** Zoom in. */
export function PlusSign() {
  return (
    <Sign>
      <path d="M10 4.17v11.66M4.17 10h11.66" />
    </Sign>
  );
}

/** Zoom out. */
export function MinusSign() {
  return (
    <Sign>
      <path d="M4.17 10h11.66" />
    </Sign>
  );
}

/** Help: a question mark in a ring. */
export function HelpSign() {
  return (
    <Sign>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M7.9 7.9a2.15 2.15 0 1 1 3.1 1.92c-.63.32-1 .76-1 1.43" />
      <path d="M10 13.6h.01" strokeWidth={2} />
    </Sign>
  );
}

/** Something done: a tick in a ring. */
export function DoneSign() {
  return (
    <Sign>
      <circle cx="10" cy="10" r="7.5" />
      <path d="m6.9 10.3 2.15 2.15 4.05-4.65" />
    </Sign>
  );
}

/** No connection: a cloud struck through. */
export function OfflineSign() {
  return (
    <Sign>
      <path d="M6.1 6A5 5 0 0 0 5.3 7.9 3.85 3.85 0 0 0 5.8 15.6H13.6M8.6 4.6a5 5 0 0 1 6.05 4 3.6 3.6 0 0 1 1.9 5.7" />
      <path d="M3.33 3.33 16.67 16.67" />
    </Sign>
  );
}

/** A route: a line winding from one end to the other. */
export function RouteSign() {
  return (
    <Sign>
      <circle cx="4.75" cy="15.25" r="2.1" />
      <circle cx="15.25" cy="4.75" r="2.1" />
      <path d="M9.5 15.25h4.1a2.62 2.62 0 0 0 0-5.25H6.4a2.62 2.62 0 0 1 0-5.25h4.1" />
    </Sign>
  );
}

/** Something to look at: an exclamation mark in a triangle. */
export function WarningSign() {
  return (
    <Sign>
      <path d="M8.75 3.6 2.4 14.35a1.45 1.45 0 0 0 1.25 2.2h12.7a1.45 1.45 0 0 0 1.25-2.2L11.25 3.6a1.45 1.45 0 0 0-2.5 0Z" />
      <path d="M10 8v3.1" />
      <path d="M10 13.7h.01" strokeWidth={2} />
    </Sign>
  );
}

/** Something waited for: a clock. */
export function WaitingSign() {
  return (
    <Sign>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 5.9V10l2.75 1.65" />
    </Sign>
  );
}

/** The locator's arrow, the map on the editor. */
export function NavigationSign() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d={NAVIGATION_PATH} />
    </svg>
  );
}

/** The same in outline, the map moved off them. */
export function NavigationOutlineSign() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={NAVIGATION_PATH} />
    </svg>
  );
}

/** The arrow in a ring with a north mark, the map turned the way they face: LocatorButton's, cut to its edges, its line a half heavier as it is drawn smaller here. */
export function CompassSign() {
  return (
    <svg viewBox="7.5 6.5 33 33" fill="currentColor" aria-hidden>
      <circle cx="24" cy="25" r="13" fill="none" stroke="currentColor" strokeWidth={2.5} />
      <rect x="22.75" y="7" width="2.5" height="5" rx="1.25" />
      <path transform="translate(17 17.5) scale(0.5833)" d={NAVIGATION_PATH} />
    </svg>
  );
}
