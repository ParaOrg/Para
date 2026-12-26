import type { ReactNode } from 'react';

/** The studio's own small signs, drawn on a 16 grid with a 1.25 line in the text's colour. */
const SIGNS = {
  /** A head and shoulders: the account. */
  person: (
    <>
      <circle cx="8" cy="5" r="2.75" />
      <path d="M2.75 14c.3-2.7 2.4-4.25 5.25-4.25S12.95 11.3 13.25 14" />
    </>
  ),
  /** A closed padlock: the password. */
  lock: (
    <>
      <rect x="2.75" y="6.5" width="10.5" height="7.5" rx="2" />
      <path d="M5.25 6.25V4.75a2.75 2.75 0 0 1 5.5 0v1.5M8 9.5v1.5" />
    </>
  ),
  /** A cog: Settings. */
  cog: (
    <>
      <circle cx="8" cy="8" r="2" />
      <path d="M6.9 1.9h2.2l.45 1.6 1.2.7 1.6-.4 1.1 1.9-1.15 1.2v1.4l1.15 1.2-1.1 1.9-1.6-.4-1.2.7-.45 1.6H6.9l-.45-1.6-1.2-.7-1.6.4-1.1-1.9L3.7 8.7V7.3L2.55 6.1l1.1-1.9 1.6.4 1.2-.7z" />
    </>
  ),
  /** An arrow leaving a door: Sign out. */
  'sign-out': (
    <>
      <path d="M13 5V4.25A2.25 2.25 0 0 0 10.75 2h-5.5A2.25 2.25 0 0 0 3 4.25v7.5A2.25 2.25 0 0 0 5.25 14h5.5A2.25 2.25 0 0 0 13 11.75V11" />
      <path d="M6.5 8h7.25M11.75 5.75 14 8l-2.25 2.25" />
    </>
  ),
  /** A clock: wait, or something whose time is over. */
  clock: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.75V8l2 1.5" />
    </>
  ),
  /** A cloud struck through: no connection. */
  offline: (
    <>
      <path d="M5.1 4.6A3.75 3.75 0 0 0 4.4 6 3.25 3.25 0 0 0 4.75 12.5H11M6.9 3.4a3.75 3.75 0 0 1 4.6 3.1 2.9 2.9 0 0 1 2.6 4.6" />
      <path d="m2.5 2 11.25 12" />
    </>
  ),
  /** A tick in a ring: passed, or kept. */
  passed: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="m5.5 8.25 1.75 1.75 3.25-3.75" />
    </>
  ),
  /** A tick alone: chosen, or done. */
  tick: <path d="m3.25 8.6 3.1 3.15 6.4-7.25" />,
  /** Scissors: cut short. */
  scissors: (
    <>
      <circle cx="4.25" cy="4.25" r="1.85" />
      <circle cx="4.25" cy="11.75" r="1.85" />
      <path d="M5.8 5.3 13.5 11M5.8 10.7 13.5 5" />
    </>
  ),
  /** A line on its own: left behind. */
  dash: <path d="M3.75 8h8.5" />,
  /** A triangle with its mark: a warning, which stops nothing. */
  warning: (
    <>
      <path d="M7.1 2.6 1.9 11.7A1.05 1.05 0 0 0 2.8 13.25h10.4a1.05 1.05 0 0 0 .9-1.55L8.9 2.6a1.05 1.05 0 0 0-1.8 0Z" />
      <path d="M8 6v3M8 11.1h.01" />
    </>
  ),
  /** A finger pressing: the next tap on the map is waited for. */
  tap: (
    <path d="M6 9.25V3.4a1.15 1.15 0 0 1 2.3 0v3.7l3.1.55a1.6 1.6 0 0 1 1.3 1.75l-.25 2.2a2.5 2.5 0 0 1-2.5 2.2H8.6a2.5 2.5 0 0 1-2-1L4.2 9.7a1.1 1.1 0 0 1 1.7-1.4Z" />
  ),
  /** Keys on a board: the keyboard shortcuts. */
  keyboard: (
    <>
      <rect x="1.75" y="3.75" width="12.5" height="8.5" rx="2" />
      <path d="M4.5 6.5h.01M6.85 6.5h.01M9.15 6.5h.01M11.5 6.5h.01M4.5 9.5h.01M11.5 9.5h.01M6.75 9.5h2.5" />
    </>
  ),
  /** A picture in its frame, a hill and the sun: a signboard's. */
  picture: (
    <>
      <rect x="2.25" y="2.25" width="11.5" height="11.5" rx="2.5" />
      <circle cx="10.25" cy="5.75" r="1.1" />
      <path d="m2.5 11.25 2.9-2.9a1.25 1.25 0 0 1 1.75 0l4.6 4.9" />
    </>
  ),
  /** An arrow out of a box: a page that opens elsewhere. */
  elsewhere: (
    <>
      <path d="M7 3.25H5A2.25 2.25 0 0 0 2.75 5.5V11A2.25 2.25 0 0 0 5 13.25h5.5A2.25 2.25 0 0 0 12.75 11V9" />
      <path d="M9.75 2.75h3.5v3.5M13 3 7.5 8.5" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type StudioSign = keyof typeof SIGNS;

interface StudioIconProps {
  sign: StudioSign;
}

/** One of the studio's own signs, beside words that say the same: a screen reader skips it. */
export function StudioIcon({ sign }: StudioIconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="size-full"
    >
      {SIGNS[sign]}
    </svg>
  );
}
