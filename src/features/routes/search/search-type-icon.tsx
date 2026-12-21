import type { ReactNode } from 'react';

import { HintuanIcon, TerminalIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import {
  BarangayIcon,
  CityIcon,
  FerryIcon,
  PinIcon,
  ShopIcon,
  StationIcon,
  StreetIcon,
} from './search-icons';
import type { SearchIconKind } from './search-row-facts-type';

/** Each kind's glyph: the Icons page's T and H discs, else the proposal's plain glyphs. */
const GLYPH = {
  terminal: <TerminalIcon />,
  hintuan: <HintuanIcon />,
  station: <StationIcon />,
  ferry: <FerryIcon />,
  city: <CityIcon />,
  barangay: <BarangayIcon />,
  place: <ShopIcon />,
  street: <StreetIcon />,
  pin: <PinIcon />,
} satisfies Record<SearchIconKind, ReactNode>;

/** The discs are drawn in the text's own colour; the line glyphs a step lighter, as drawn. */
const IS_DISC = { terminal: true, hintuan: true } as const;

interface SearchTypeIconProps {
  kind: SearchIconKind;
}

/**
 * The plain glyph before a search row's name (Studio search proposal, question 7): what kind of
 * thing it is. Decorative: the row's second line says the kind in words.
 */
export function SearchTypeIcon({ kind }: SearchTypeIconProps) {
  const isDisc = kind in IS_DISC;
  return (
    <span
      aria-hidden
      className={cn(
        'block size-6 shrink-0 *:size-full',
        isDisc ? 'text-text-primary' : 'text-text-secondary',
      )}
    >
      {GLYPH[kind]}
    </span>
  );
}
