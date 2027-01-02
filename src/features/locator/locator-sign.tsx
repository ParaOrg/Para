import type { ComponentType } from 'react';

import { NAVIGATION_PATH } from '@/shared/ui/navigation-path';

import type { LocatorMode } from './locator-button';

interface LocatorSignProps {
  mode: LocatorMode;
  /** TrackedLocation's arrow, degrees clockwise from the screen's up; null, it points up. */
  heading: number | null;
}

/** What the LocatorButton shows for each mode. */
const SIGN = {
  LocationOff: NavigationOffIcon,
  TrackOwnLocation: NavigationOutlineIcon,
  TrackedLocation: NavigationIcon,
  TracksTheMapBasedOnCompassFacing: CompassIcon,
} satisfies Record<LocatorMode, ComponentType<{ heading: number | null }>>;

export function LocatorSign({ mode, heading }: LocatorSignProps) {
  const Sign = SIGN[mode];
  return <Sign heading={heading} />;
}

/** Figma's `navigation-off` (3872:5982), 28 px in 10 around, in Content/tertiary (3870:5437). */
function NavigationOffIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
      className="size-7 text-content-tertiary"
    >
      <path d="M18 11.9004C18 8.53145 15.2693 5.80078 11.9004 5.80078C8.53146 5.80078 5.80079 8.53145 5.80079 11.9004C5.80079 15.2693 8.53146 18 11.9004 18C15.2693 18 18 15.2693 18 11.9004ZM19.8008 11.9004C19.8008 16.2634 16.2635 19.8008 11.9004 19.8008C7.53735 19.8008 4.00001 16.2634 4.00001 11.9004C4.00001 7.53734 7.53735 4 11.9004 4C16.2635 4 19.8008 7.53734 19.8008 11.9004Z" />
      <path d="M14 11.9004C14 10.7406 13.0602 9.80078 11.9004 9.80078C10.7406 9.80078 9.80079 10.7406 9.80079 11.9004C9.80079 13.0602 10.7406 14 11.9004 14C13.0602 14 14 13.0602 14 11.9004ZM15.8008 11.9004C15.8008 14.0543 14.0543 15.8008 11.9004 15.8008C9.74649 15.8008 8.00001 14.0543 8.00001 11.9004C8.00001 9.74648 9.74649 8 11.9004 8C14.0543 8 15.8008 9.74648 15.8008 11.9004Z" />
      <path d="M21.9004 11C22.3975 11 22.8008 11.4033 22.8008 11.9004C22.8008 12.3974 22.3975 12.8008 21.9004 12.8008H18.9004C18.4033 12.8008 18 12.3974 18 11.9004C18 11.4033 18.4033 11 18.9004 11H21.9004Z" />
      <path d="M4.90039 11C5.39745 11 5.80079 11.4033 5.80079 11.9004C5.80079 12.3974 5.39745 12.8008 4.90039 12.8008H1.90039C1.40333 12.8008 1 12.3974 1 11.9004C1 11.4033 1.40333 11 1.90039 11H4.90039Z" />
      <path d="M11 21.9004V18.9004C11 18.4033 11.4033 18 11.9004 18C12.3975 18 12.8008 18.4033 12.8008 18.9004V21.9004C12.8008 22.3974 12.3975 22.8008 11.9004 22.8008C11.4033 22.8008 11 22.3974 11 21.9004Z" />
      <path d="M11.0039 4.90039V1.90039C11.0039 1.40333 11.4072 1 11.9043 1C12.4014 1 12.8047 1.40333 12.8047 1.90039V4.90039C12.8047 5.39745 12.4014 5.80078 11.9043 5.80078C11.4072 5.80078 11.0039 5.39745 11.0039 4.90039Z" />
    </svg>
  );
}

/** `navigation` in outline, 1.8 in Content/tertiary (5576:2721). */
function NavigationOutlineIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinejoin="round"
      aria-hidden
      className="size-6 text-content-tertiary"
    >
      <path d={NAVIGATION_PATH} />
    </svg>
  );
}

/** `navigation` filled in Brand/surface (5576:2724), turned the way the phone faces. */
function NavigationIcon({ heading }: { heading: number | null }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
      className="size-6 text-brand-surface transition-[rotate] duration-200 motion-reduce:transition-none"
      style={heading === null ? undefined : { rotate: `${heading}deg` }}
    >
      <path d={NAVIGATION_PATH} />
    </svg>
  );
}

/** `navigation` at 14 in a 28 ring of 2 with a north mark on it, in Brand/surface (5576:2733). */
function CompassIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden className="size-12 text-brand-surface">
      <circle cx="24" cy="25" r="13" fill="none" stroke="currentColor" strokeWidth={2} />
      <rect x="23" y="7" width="2" height="5" rx="1" />
      <path transform="translate(17 17.5) scale(0.5833)" d={NAVIGATION_PATH} />
    </svg>
  );
}
