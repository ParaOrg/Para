import type { MapLibreMap } from 'maplibre-gl';
import { useState } from 'react';

import { fitArea } from '@/features/routes/map/area-outline';
import { lookAt } from '@/features/routes/map/look-at';
import type { Hotspot } from '@/features/routes/model/hotspots';
import type { SearchRowFacts } from '@/features/routes/search/search-row-facts-type';
import { boxToOpen, type SearchRow } from '@/features/routes/search/search-rows';
import type { SpotSource } from '@/features/routes/search/spot-source';
import type { AreaSource } from '@/features/routes/search/use-areas';
import type { BBox, LngLat } from '@/shared/utils/geo';

import type { RecentSearch } from './recent-searches';
import { pickedFacts } from './search-row-facts';
import type { PickedStreet } from './use-street-line';
import type { SearchableHotspots } from '../data/search-hotspots';

interface SearchPicksInputs {
  map: MapLibreMap | null;
  searchable: SearchableHotspots;
  /** A line is being drawn: a pick then only moves the camera (decision 46). */
  isDrawing: boolean;
  /** A saved hotspot's card, in the workshop; left out on the Contributors map. */
  onOpenHotspot?: (hotspotId: string) => void;
}

/** Where the pin is, and which pick put it there, so a second pick on the same point shows anew. */
export interface SearchMarkAt {
  at: LngLat;
  id: number;
}

/** A picked result as a street to draw, if it is one. */
const streetOf = (
  { icon, label }: Pick<SearchRowFacts, 'icon' | 'label'>,
  box: BBox | undefined,
): PickedStreet | null => (icon === 'street' && box ? { name: label, box } : null);

/**
 * What a studio search pick does on the map. A saved hotspot opens its card, as a tap on its box
 * does; a draft (no card yet), anything found while a line is drawn, a landmark, a store or a
 * recent point takes the camera there (fitted to a street's length) and leaves the search's pin;
 * an area is the area source's (its outline). Whatever opens no card is `picked`, said
 * on a card of the search's own.
 * `showMark` is the areas' and the spots' way to the pin, so it is given before the sources.
 */
export function useSearchPicks({ map, searchable, isDrawing, onOpenHotspot }: SearchPicksInputs) {
  const [mark, setMark] = useState<SearchMarkAt | null>(null);
  const [picked, setPicked] = useState<SearchRowFacts | null>(null);
  const [street, setStreet] = useState<PickedStreet | null>(null);

  const showMark = (at: LngLat) => setMark((last) => ({ at, id: (last?.id ?? 0) + 1 }));
  const lookAndMark = (point: LngLat) => {
    lookAt(map, point);
    showMark(point);
  };

  // True when the card opened: then the search has none to show.
  const openOrLook = (hotspot: Hotspot): boolean => {
    if (onOpenHotspot && !isDrawing && !searchable.draftIds.has(hotspot.id)) {
      onOpenHotspot(hotspot.id);
      return true;
    }
    lookAndMark(hotspot.point.coordinates);
    return false;
  };

  const pickRow = (row: SearchRow, areas: AreaSource, spots: SpotSource) => {
    setMark(null);
    let isCardOpen = false;
    if (row.type === 'place') isCardOpen = openOrLook(boxToOpen(row.match));
    else if (row.type === 'area') areas.onPick(row.match.area);
    else if (row.type === 'spot') spots.onPick(row.match.spot);
    else lookAndMark(row.match.landmark.point);
    const facts = pickedFacts(row);
    setPicked(isCardOpen ? null : facts);
    setStreet(streetOf(facts, row.type === 'spot' ? row.match.spot.box : undefined));
  };

  // A recent hotspot since deleted is still a point: the camera goes there.
  const pickRecent = (recent: RecentSearch, areas: AreaSource) => {
    setMark(null);
    const { target } = recent;
    const hotspot =
      target.type === 'hotspot' && searchable.hotspots.find(({ id }) => id === target.hotspotId);
    let isCardOpen = false;
    if (hotspot) isCardOpen = openOrLook(hotspot);
    else if (target.type === 'area') areas.onPick(target.area);
    else if (target.type === 'point' && target.box) {
      fitArea(map, target.box);
      showMark(recent.point);
    } else lookAndMark(recent.point);
    setPicked(isCardOpen ? null : { ...recent, note: null });
    setStreet(streetOf(recent, target.type === 'point' ? target.box : undefined));
  };

  return {
    mark,
    picked,
    /** The street picked, drawn whole on the map. */
    street,
    showMark,
    /** The pin alone goes: an area whose outline shows where it is. */
    dropMark: () => setMark(null),
    pickRow,
    pickRecent,
    /** The search starts over or is cleared: the pin and the card go. */
    forget: () => {
      setMark(null);
      setPicked(null);
      setStreet(null);
    },
  };
}
