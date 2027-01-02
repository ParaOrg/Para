import type { ReactNode } from 'react';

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

/** Figma's `navigation`, locator-button.tsx's path: the editor's own place. */
const NAVIGATION_PATH =
  'M12.0001 1.53516C11.1042 1.53514 10.5331 2.19076 10.1081 2.89559C9.67761 3.60963 9.23548 4.65184 8.68897 5.94021L5.5662 13.2996C4.85417 14.9779 4.29402 16.2983 4.00081 17.2841C3.85276 17.7819 3.75435 18.2512 3.75791 18.6708C3.76165 19.1043 3.87589 19.5455 4.2121 19.8934C4.33984 20.0255 4.48387 20.1411 4.64066 20.2371C5.05328 20.4898 5.50977 20.5054 5.93385 20.4148C6.34389 20.327 6.77964 20.1297 7.23307 19.8772C8.12944 19.3781 9.29314 18.5469 10.7716 17.4908L10.8226 17.4543C11.2011 17.184 11.4411 17.0144 11.6361 16.9032C11.8168 16.8003 11.9012 16.7828 11.9563 16.7795C11.9853 16.7777 12.0149 16.7777 12.0438 16.7795C12.099 16.7828 12.1833 16.8003 12.3641 16.9033C12.5591 17.0144 12.7992 17.1841 13.1776 17.4543L13.2283 17.4906C14.7069 18.5467 15.8707 19.378 16.7671 19.8772C17.2206 20.1297 17.6563 20.327 18.0663 20.4148C18.4904 20.5054 18.9469 20.4898 19.3595 20.2371C19.5163 20.1411 19.6604 20.0255 19.7881 19.8934C20.1243 19.5455 20.2385 19.1043 20.2423 18.6709C20.2458 18.2513 20.1481 17.7824 20 17.2848C19.7078 16.3021 19.1498 14.9867 18.4409 13.3159L15.3164 5.95136C14.7677 4.65802 14.3238 3.61165 13.8921 2.89558C13.4671 2.19075 12.896 1.53511 12.0001 1.53516Z';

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

/** The arrow in a ring with a north mark, the map turned the way they face: LocatorButton's, its edges cut. */
export function CompassSign() {
  return (
    <svg viewBox="7.5 6.5 33 33" fill="currentColor" aria-hidden>
      <circle cx="24" cy="25" r="13" fill="none" stroke="currentColor" strokeWidth={2.5} />
      <rect x="22.75" y="7" width="2.5" height="5" rx="1.25" />
      <path transform="translate(17 17.5) scale(0.5833)" d={NAVIGATION_PATH} />
    </svg>
  );
}
