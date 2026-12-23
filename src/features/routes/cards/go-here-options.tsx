import { useEffect, useMemo, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';

import { GoHereOption } from './go-here-option';
import { fareRoom, type OptionStops } from './option-fare';
import { optionTitle } from './option-words';
import { farePesos } from './trip-fare';
import { useOptionFare, type LoadLine } from './use-option-fare';
import type { OneRideOption } from '../model/one-ride-options';

interface Pricing {
  stops: OptionStops;
  loadLine: LoadLine;
  /** The fare the commuter picked on a trip's tile: Discounted, or Regular (useFareKind). */
  isDiscounted: boolean;
}

interface GoHereOptionsProps extends Pricing {
  /** The rows on show, best first. */
  shown: readonly OneRideOption[];
  /** How many more there are; 0: no "More ways". */
  moreCount: number;
  /** The titles more than one way in the list has: those rows say their via too. */
  alike: ReadonlySet<string>;
  /** Nothing within 600 m of both ends: these walks are longer. */
  isWidened: boolean;
  onShowAll: () => void;
  /** A way pressed, and its title as its row says it. */
  onOpen: (option: OneRideOption, title: string) => void;
}

interface PricedOptionProps extends Pricing {
  option: OneRideOption;
  isViaSaid: boolean;
  onOpen: (option: OneRideOption, title: string) => void;
}

/** A row with its fare, read once the row is on show. */
function PricedOption({
  option,
  isViaSaid,
  onOpen,
  stops,
  loadLine,
  isDiscounted,
}: PricedOptionProps) {
  const fare = useOptionFare(option, stops, loadLine);
  const { hotspots, hotspotsAlong } = stops;
  // The ride is measured on its line: kept off each drag of the sheet, as the search is (useGoHere).
  const room = useMemo(
    () => fareRoom(option, { hotspots, hotspotsAlong }, isDiscounted),
    [option, hotspots, hotspotsAlong, isDiscounted],
  );
  return (
    <GoHereOption
      option={option}
      isViaSaid={isViaSaid}
      fare={fare ? farePesos(fare, isDiscounted) : null}
      fareRoom={room}
      onOpen={() => onOpen(option, optionTitle(option.direction, isViaSaid))}
    />
  );
}

/** Go here's ways there (Figma frames 8 and 8b): the best, then "More ways" for the rest. */
export function GoHereOptions({
  shown,
  moreCount,
  alike,
  isWidened,
  onShowAll,
  onOpen,
  ...pricing
}: GoHereOptionsProps) {
  const list = useRef<HTMLUListElement>(null);
  /** The first row "More ways" added, for the focus: the button it was on is gone. */
  const firstAdded = useRef<number | null>(null);
  useEffect(() => {
    const at = firstAdded.current;
    firstAdded.current = null;
    if (at !== null) list.current?.children[at]?.querySelector('button')?.focus();
  }, [shown]);
  const handleShowAll = () => {
    firstAdded.current = shown.length;
    onShowAll();
  };
  return (
    <>
      {isWidened ? (
        <div className="px-4 pb-2">
          <div className="flex flex-col gap-0.5 rounded-xl bg-brand-surface-pale p-3 text-sm/5">
            <p className="font-semibold text-text-primary">
              No ride within 600 m. Showing walks up to 1 km.
            </p>
            <p className="text-text-secondary">The walks below are longer than usual.</p>
          </div>
        </div>
      ) : (
        <p className="px-4 pb-1 text-xs/4 text-text-secondary">
          One ride each · least walking first
        </p>
      )}
      <ul ref={list}>
        {shown.map((option) => (
          <li key={option.direction.id}>
            <PricedOption
              option={option}
              isViaSaid={alike.has(optionTitle(option.direction))}
              onOpen={onOpen}
              {...pricing}
            />
          </li>
        ))}
      </ul>
      {moreCount > 0 && (
        <div className="flex justify-center py-2">
          <Button
            variant="plain"
            size="small"
            label={`More ways (${moreCount})`}
            onClick={handleShowAll}
          />
        </div>
      )}
    </>
  );
}
