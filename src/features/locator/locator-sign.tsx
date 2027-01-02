import type { LocatorMode } from './locator-button';

interface LocatorSignProps {
  mode: LocatorMode;
  /** TrackedLocation's arrow, degrees clockwise from the screen's up; null, it points up. */
  heading: number | null;
}

/** What the LocatorButton shows for each mode. */
export function LocatorSign({ mode, heading }: LocatorSignProps) {
  if (mode === 'LocationOff') return <NavigationOffIcon />;
  if (mode === 'TrackOwnLocation') return <NavigationOutlineIcon />;
  if (mode === 'TrackedLocation') return <NavigationIcon heading={heading} />;
  return <CompassIcon />;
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

/** Figma's `navigation` (3656:1687), its one path. */
const NAVIGATION_PATH =
  'M12.0001 1.53516C11.1042 1.53514 10.5331 2.19076 10.1081 2.89559C9.67761 3.60963 9.23548 4.65184 8.68897 5.94021L5.5662 13.2996C4.85417 14.9779 4.29402 16.2983 4.00081 17.2841C3.85276 17.7819 3.75435 18.2512 3.75791 18.6708C3.76165 19.1043 3.87589 19.5455 4.2121 19.8934C4.33984 20.0255 4.48387 20.1411 4.64066 20.2371C5.05328 20.4898 5.50977 20.5054 5.93385 20.4148C6.34389 20.327 6.77964 20.1297 7.23307 19.8772C8.12944 19.3781 9.29314 18.5469 10.7716 17.4908L10.8226 17.4543C11.2011 17.184 11.4411 17.0144 11.6361 16.9032C11.8168 16.8003 11.9012 16.7828 11.9563 16.7795C11.9853 16.7777 12.0149 16.7777 12.0438 16.7795C12.099 16.7828 12.1833 16.8003 12.3641 16.9033C12.5591 17.0144 12.7992 17.1841 13.1776 17.4543L13.2283 17.4906C14.7069 18.5467 15.8707 19.378 16.7671 19.8772C17.2206 20.1297 17.6563 20.327 18.0663 20.4148C18.4904 20.5054 18.9469 20.4898 19.3595 20.2371C19.5163 20.1411 19.6604 20.0255 19.7881 19.8934C20.1243 19.5455 20.2385 19.1043 20.2423 18.6709C20.2458 18.2513 20.1481 17.7824 20 17.2848C19.7078 16.3021 19.1498 14.9867 18.4409 13.3159L15.3164 5.95136C14.7677 4.65802 14.3238 3.61165 13.8921 2.89558C13.4671 2.19075 12.896 1.53511 12.0001 1.53516Z';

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
