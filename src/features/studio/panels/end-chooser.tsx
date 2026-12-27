import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';

import { Button } from '@/design-system/primitives/button';
import { coarsePointer } from '@/features/routes/map/tap';
import type { DirectionRow } from '@/features/routes/model/routes';
import { MagnifierIcon } from '@/features/routes/search/magnifier-icon';

import { EndOfferList } from './end-offer-list';
import { endOffers, offersNamed } from './end-offers';
import { FormHeader } from './form-header';
import { NewPlaceForm } from './new-place-form';
import { NEW_PLACE_KEY } from './place-picker';
import { PlaceSearchField } from './place-search-field';
import type { EndKind, useSaveEnds } from './use-save-ends';
import { PlusSign } from '../common/map-signs';
import { PanelEmpty } from '../common/panel-empty';
import { SheetBar } from '../common/sheet-bar';
import { SheetBody } from '../common/sheet-body';
import { SheetGrip } from '../common/sheet-grip';

interface EndChooserProps {
  /** The heading's id: the form is named by it. */
  headingId: string;
  /** Which end of the line is picked, in the way its jeeps run. */
  kind: EndKind;
  ends: ReturnType<typeof useSaveEnds>;
  directions: DirectionRow[];
  linkedTo: (boxId: string) => readonly string[];
  isPhone: boolean;
  /** Picked, or not after all: back to the details. */
  onDone: () => void;
}

/**
 * Where a route starts or ends (the studio's Figma, E2), in the place of its details: a search, the
 * places closest to that end of the line first, every other one, and the way to make a new one
 * there. The chosen place is the route's for both its directions.
 */
export function EndChooser({
  headingId,
  kind,
  ends,
  directions,
  linkedTo,
  isPhone,
  onDone,
}: EndChooserProps) {
  const [typed, setTyped] = useState('');
  const bodyRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const { at, choice } = ends[kind];
  const { places, making, pickChoice } = ends;
  // The start is the route's head, its Origin, but on the way back.
  const isHead = (kind === 'start') !== ends.isFromTail;
  const word = isHead ? 'origin' : 'destination';
  const offers = useMemo(
    () => endOffers({ places, at, directions, linkedTo }),
    [places, at, directions, linkedTo],
  );
  const near = offersNamed(offers.near, typed);
  const others = offersNamed(offers.others, typed);

  // Not under a finger, where it would open the keyboard over the list.
  useEffect(() => {
    if (making) return;
    if (coarsePointer()) bodyRef.current?.focus({ preventScroll: true });
    else searchRef.current?.focus();
  }, [making]);

  const handlePick = (value: string) => {
    pickChoice(kind, value);
    onDone();
  };
  const title = making ? `New place for the ${word}` : `Choose the ${word}`;
  const picking = { choice, onPick: handlePick };
  const handleBack = () => (making ? ends.closeMaking() : onDone());
  // Escape is the way back here, and no longer the drawing's.
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    handleBack();
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape is caught once for whatever in it has the focus; every control inside is itself reachable and operable
    <div
      data-testid="end-chooser"
      data-needs-room
      onKeyDown={handleKeyDown}
      className="flex min-h-0 flex-col"
    >
      <SheetBar title={title} detail={`Near the line’s ${kind}`} />
      <FormHeader
        id={headingId}
        title={title}
        backLabel={making ? 'Back to the places' : 'Back to the details'}
        onBack={handleBack}
        isPhone={isPhone}
      />
      <SheetBody>
        {isPhone && <SheetGrip hasFull={false} />}
        <div
          ref={bodyRef}
          tabIndex={-1}
          className="flex min-h-0 flex-col gap-4 overflow-y-auto px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] outline-none sm:pb-4 lg:px-5 lg:pt-5 lg:pb-5"
        >
          {making && at ? (
            <NewPlaceForm
              end={isHead ? 'Head' : 'Tail'}
              centre={at}
              defaultKind={isHead ? 'terminal' : 'hintuan'}
              hotspots={ends.hotspots}
              directions={directions}
              onSaved={(saved) => {
                ends.handlePlaceSaved(saved);
                onDone();
              }}
              onCancel={ends.closeMaking}
              isBare
            />
          ) : (
            <>
              <PlaceSearchField ref={searchRef} value={typed} onChange={setTyped} />
              <EndOfferList heading={`Near the line’s ${kind}`} offers={near} isNear {...picking} />
              <EndOfferList heading="Other places" offers={others} {...picking} />
              {near.length + others.length === 0 && typed.trim() !== '' && (
                <PanelEmpty
                  icon={<MagnifierIcon />}
                  title={`Nothing found for “${typed.trim()}”`}
                  detail="Check the spelling, or add it as a new place."
                  action={{ label: 'Clear search', onPress: () => setTyped('') }}
                />
              )}
              {at && (
                <span className="flex shrink-0 self-start">
                  <Button
                    variant="plain"
                    label="New place here"
                    firstIcon={<PlusSign />}
                    onClick={() => pickChoice(kind, NEW_PLACE_KEY)}
                  />
                </span>
              )}
            </>
          )}
        </div>
      </SheetBody>
    </div>
  );
}
