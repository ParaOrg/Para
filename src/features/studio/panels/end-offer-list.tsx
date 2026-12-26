import { useId } from 'react';

import { EndOfferRow } from './end-offer-row';
import type { EndOffer } from './end-offers';

interface EndOfferListProps {
  heading: string;
  offers: readonly EndOffer[];
  /** Near the line's end: each says how far from it. */
  isNear?: boolean;
  /** The one the end has now. */
  choice: string;
  onPick: (value: string) => void;
}

/** One list of the places an end can be; nothing when none is in it. */
export function EndOfferList({
  heading,
  offers,
  isNear = false,
  choice,
  onPick,
}: EndOfferListProps) {
  const id = useId();
  if (offers.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex shrink-0 flex-col gap-2">
      <h3 id={id} className="text-sm/5 font-semibold text-para-text-primary">
        {heading}
      </h3>
      <ul className="-mx-2 flex flex-col">
        {offers.map((offer) => (
          <EndOfferRow
            key={offer.value}
            offer={offer}
            isNear={isNear}
            isPicked={offer.value === choice}
            onPick={onPick}
          />
        ))}
      </ul>
    </section>
  );
}
