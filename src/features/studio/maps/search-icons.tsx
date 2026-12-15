// The Studio search proposal's glyphs (Figma 5114:2718 and 5103:2720), each the file's own paths
// placed in a 24 square as the file places them, stroked in currentColor. Station, ferry, city,
// barangay, street, pin and external link are the proposal's placeholders until the owner draws
// them into the Icons page; shop is the codebase's Maki shop (CC0) as the proposal shows it.

import type { ReactNode } from 'react';

/** A 24 square whose drawing sits at the file's offset, in strokes 1.75 wide unless said. */
function Glyph({
  at,
  width = 1.75,
  children,
}: {
  at: string;
  width?: number;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <g transform={`translate(${at})`}>{children}</g>
    </svg>
  );
}

export function StationIcon() {
  return (
    <Glyph at="4.125 2.125">
      <path d="M3.875 0.875H11.875C13.5319 0.875 14.875 2.21815 14.875 3.875V11.875C14.875 13.5319 13.5319 14.875 11.875 14.875H3.875C2.21815 14.875 0.875 13.5319 0.875 11.875V3.875C0.875 2.21815 2.21815 0.875 3.875 0.875Z" />
      <path d="M0.875 7.875H14.875M4.875 11.375H4.885M10.875 11.375H10.885M3.875 18.875L5.875 14.875M11.875 18.875L9.875 14.875" />
    </Glyph>
  );
}

export function FerryIcon() {
  return (
    <Glyph at="2.125 5.125">
      <path d="M1.875 9.875L3.375 4.875H16.375L17.875 9.875" />
      <path d="M5.875 4.875V0.875H13.875V4.875" />
      <path d="M0.875 13.875C2.375 14.875 3.875 14.875 5.375 13.875C6.875 12.875 8.375 12.875 9.875 13.875C11.375 14.875 12.875 14.875 14.375 13.875C15.875 12.875 17.375 12.875 18.875 13.875" />
    </Glyph>
  );
}

export function CityIcon() {
  return (
    <Glyph at="2.125 4.125">
      <path d="M1.875 16.875V3.875L7.875 0.875V16.875" />
      <path d="M7.875 16.875V5.875H17.875V16.875" />
      <path d="M0.875 16.875H18.875" />
      <path d="M10.875 9.875H14.875M10.875 12.875H14.875M4.375 6.875H5.375M4.375 9.875H5.375M4.375 12.875H5.375" />
    </Glyph>
  );
}

export function BarangayIcon() {
  return (
    <Glyph at="3.125 4.125">
      <path d="M0.875 6.875L8.875 0.875L16.875 6.875" />
      <path d="M2.875 5.875V15.875H14.875V5.875" />
      <path d="M6.875 15.875V10.875H10.875V15.875" />
    </Glyph>
  );
}

export function StreetIcon() {
  return (
    <Glyph at="4.125 2.125">
      <path d="M3.875 0.875L0.875 18.875M11.875 0.875L14.875 18.875" />
      <path d="M7.875 1.875V4.875M7.875 8.875V11.875M7.875 15.875V17.875" />
    </Glyph>
  );
}

export function PinIcon() {
  return (
    <Glyph at="4.125 1.625">
      <path d="M7.875 19.375C7.875 19.375 0.875 13.175 0.875 7.875C0.875 6.01848 1.6125 4.23801 2.92525 2.92525C4.23801 1.6125 6.01848 0.875 7.875 0.875C9.73152 0.875 11.512 1.6125 12.8247 2.92525C14.1375 4.23801 14.875 6.01848 14.875 7.875C14.875 13.175 7.875 19.375 7.875 19.375Z" />
      <path d="M10.375 7.875C10.375 9.25571 9.25571 10.375 7.875 10.375C6.49429 10.375 5.375 9.25571 5.375 7.875C5.375 6.49429 6.49429 5.375 7.875 5.375C9.25571 5.375 10.375 6.49429 10.375 7.875Z" />
    </Glyph>
  );
}

export function ExternalLinkIcon() {
  return (
    <Glyph at="3.125 3.125">
      <path d="M10.875 0.875H16.875V6.875" />
      <path d="M16.875 0.875L7.875 9.875" />
      <path d="M14.875 10.875V15.875C14.875 16.4273 14.4273 16.875 13.875 16.875H1.875C1.32272 16.875 0.875 16.4273 0.875 15.875V3.875C0.875 3.32272 1.32272 2.875 1.875 2.875H6.875" />
    </Glyph>
  );
}

/** Maki's shop (CC0), filled, as the map draws establishments. */
export function ShopIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path
        transform="translate(4 4)"
        d="M14.2187 5.33333H12.2667L11.8507 2.848C11.6799 2.08192 11.1022 1.47147 10.3467 1.25867C9.97408 1.13877 9.58603 1.07413 9.19467 1.06667H6.80533C6.41397 1.07413 6.02592 1.13877 5.65333 1.25867C4.89781 1.47147 4.32011 2.08192 4.14933 2.848L3.73333 5.33333H1.78133C1.48683 5.33152 1.24661 5.56885 1.2448 5.86347C1.24448 5.91883 1.25269 5.97387 1.26933 6.02667L3.27467 12.7467C3.48416 13.4129 4.10165 13.8662 4.8 13.8667H11.2C11.8944 13.8617 12.5063 13.4092 12.7147 12.7467L14.72 6.02667C14.8084 5.74571 14.6523 5.44629 14.3713 5.35787C14.3219 5.34229 14.2705 5.33408 14.2187 5.33333ZM4.82133 5.33333L5.20533 3.01867C5.29141 2.632 5.60384 2.33653 5.99467 2.272C6.25739 2.18923 6.53003 2.14261 6.80533 2.13333H9.19467C9.47349 2.14165 9.74987 2.18827 10.016 2.272C10.4068 2.33653 10.7193 2.632 10.8053 3.01867L11.1787 5.33333H4.77867H4.82133Z"
      />
    </svg>
  );
}

/** The field's magnifier, from the Area search proposal. */
export function MagnifierIcon() {
  return (
    <Glyph at="0 0" width={2}>
      <path d="M21 21L16.7 16.7M19 11C19 15.4183 15.4183 19 11 19C6.58172 19 3 15.4183 3 11C3 6.58172 6.58172 3 11 3C15.4183 3 19 6.58172 19 11Z" />
    </Glyph>
  );
}

/** ✕, from the Area search proposal: clear the field, take a recent search away, hide a boundary. */
export function CrossIcon() {
  return (
    <Glyph at="0 0" width={2}>
      <path d="M18 6L6 18M6 6L18 18" />
    </Glyph>
  );
}
