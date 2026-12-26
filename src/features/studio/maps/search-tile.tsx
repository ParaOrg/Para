import type { ReactNode } from 'react';

import { PinIcon } from '@/features/routes/search/search-icons';
import type {
  SearchIconKind,
  SearchRowFacts,
} from '@/features/routes/search/search-row-facts-type';
import { BusIcon, FerryIcon, HintuanIcon, TerminalIcon, TrainIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { CrosshairGlyph, FoldedMapGlyph } from './search-glyphs';
import { RouteSign } from '../common/map-signs';

/** What the studio's search draws a tile for: a result's kind, the Carousel's bus, or a route. */
export type SearchTileKind = SearchIconKind | 'carousel' | 'route';

const GLYPH = {
  terminal: <TerminalIcon />,
  hintuan: <HintuanIcon />,
  station: <TrainIcon />,
  carousel: <BusIcon />,
  ferry: <FerryIcon />,
  city: <FoldedMapGlyph />,
  barangay: <FoldedMapGlyph />,
  place: <PinIcon />,
  street: <RouteSign />,
  pin: <CrosshairGlyph />,
  route: <RouteSign />,
} satisfies Record<SearchTileKind, ReactNode>;

/** A terminal and a hintuan wear their marks' colours on the map; everything else is grey. */
const FILL: Partial<Record<SearchTileKind, string>> = {
  terminal: 'bg-map-pin-terminal-surface text-para-icon-on-action',
  hintuan: 'bg-map-pin-hintuan-surface text-para-icon-on-action',
};

/** The tile of a result: its kind's, but a station of the Carousel is a bus's. */
export function tileOf({ icon, line }: Pick<SearchRowFacts, 'icon' | 'line'>): SearchTileKind {
  return icon === 'station' && line === 'EDSA-C' ? 'carousel' : icon;
}

interface SearchTileProps {
  kind: SearchTileKind;
}

/**
 * What kind of thing a row of the studio's search is, on a tile 40 across (Figma 65:420).
 * Decorative: the row's second line says it in words.
 */
export function SearchTile({ kind }: SearchTileProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-xl',
        FILL[kind] ?? 'bg-para-surface-sunken text-para-icon-primary',
      )}
    >
      <span className="block size-6 *:size-full">{GLYPH[kind]}</span>
    </span>
  );
}
