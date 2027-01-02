import { useId, useRef, type ReactNode } from 'react';

import type { Snap } from '@/shared/ui/sheet-gesture';
import { cn } from '@/shared/utils/cn';

import { CardBlob } from './card-blob';
import { DonationCard } from './donation-card';
import { LocationIcon, RouteIcon } from './explore-cards-icons';
import { useExploreAtTop } from './use-explore-at-top';
import { useExploreSheet, type ExploreRest } from './use-explore-sheet';
import { useRaiseGlide } from './use-raise-glide';

interface ExploreCardsProps {
  /** "Turn on location…" tapped: locate, or bring the camera back (CommuterLocationHandle). */
  onLocate: () => void;
  /** Where they rest, as the height the card a tap opens over them takes (useCardStack). */
  onRest?: (snap: Snap, rest: ExploreRest) => void;
  /** Where they stand as they come: whole on a first visit, Low as a card closes. */
  startsAt?: ExploreRest;
  /** A phone's search: its head on top, and its list where the cards were. */
  search?: ExploreSearch;
}

/** A phone's search over the explore cards (IdleSheet). */
export interface ExploreSearch {
  /** The grabber, the field and Cancel (SearchSheetHead). */
  head: ReactNode;
  /** Where the search draws its list (useSearchField's `bodyAt`). */
  body: ReactNode;
  /** The field focused: they stand to the screen's top, no map above. */
  isRaised: boolean;
  /** The list stands in the cards' place. */
  isSearching: boolean;
}

/**
 * What the public map shows while no route list, place or trip is open (Figma "Show These if no
 * route lists is shown", 4852:35066): Ways to explore our app, then Help make Para better. Along
 * the bottom on a phone (FirstCard, 4885:40725 and 4885:41191) they open whole and a drag takes
 * them to Low and back, resting at one or the other (useExploreSheet), the locate-me column
 * standing 16 over them, the search's field on top (Figma 5388:2720); in the top-left corner where
 * the cards float (`@float:`, Desktop 4879:36258), 384 wide as the route list's panel, still, under
 * the page's search panel. They have no ✕ and never hide while no card is open: they go when one
 * opens and come back when it closes.
 */
export function ExploreCards({ onLocate, onRest, startsAt, search }: ExploreCardsProps) {
  const own = useRef<HTMLDivElement>(null);
  const isRaised = search?.isRaised ?? false;
  const sheet = useExploreSheet(own, onRest, startsAt, isRaised);
  useRaiseGlide(own, isRaised);
  // At the screen's top while the field is raised, and on the way down from there.
  useExploreAtTop(own, isRaised);
  const isOpen = sheet.rest === 'open';
  return (
    <div
      ref={own}
      data-testid="explore-cards"
      data-rest={isRaised ? 'raised' : sheet.rest}
      style={sheet.opensAt}
      // Raised, they stay until Cancel or a pick: the list in them scrolls instead.
      onPointerDown={isRaised ? undefined : sheet.onPointerDown}
      onFocus={sheet.onFocus}
      className={cn(
        // White under the status bar on the way down from the top too.
        'absolute inset-x-0 bottom-0 z-10 flex flex-col text-text-on-fill data-near-top:bg-bg-surface',
        isRaised ? 'top-0 touch-auto overflow-clip bg-bg-surface' : 'touch-none',
        // Its own layer, as BottomSheet's: a move is the compositor's alone, never a repaint of the
        // cards' blurred glows, which a finger on a phone feels as lag.
        'translate-y-(--explore-y) will-change-[translate] motion-reduce:transition-none',
        !sheet.isDragging && 'transition-[translate] duration-sheet ease-enter',
        'has-[[data-explore-toggle]:focus-visible]:ring-2 has-[[data-explore-toggle]:focus-visible]:ring-content-inverse has-[[data-explore-toggle]:focus-visible]:ring-inset',
        '@float:top-[var(--sheet-float-top,0px)] @float:right-auto @float:bottom-auto @float:w-96 @float:translate-none! @float:touch-auto',
      )}
    >
      {/* No notch is drawn (Figma draws none): the keyboard's way to Low and back. */}
      {!isRaised && (
        <button
          type="button"
          data-explore-toggle
          aria-expanded={isOpen}
          onClick={sheet.toggle}
          className="sr-only @float:hidden"
        >
          {isOpen ? 'Lower these cards' : 'Raise these cards'}
        </button>
      )}
      {/* Raised, moved clear of the status bar as one, and as much taller as BottomSheet's is. */}
      <div
        data-sheet-content
        className={cn(
          'flex flex-col in-data-near-top:will-change-[translate]',
          isRaised && '-mb-3 min-h-0 flex-1',
        )}
      >
        {search?.head}
        <div
          className={cn(
            'flex flex-col',
            isRaised &&
              'min-h-0 flex-1 overflow-y-auto pb-[calc(var(--map-safe-top,env(safe-area-inset-top))+0.75rem)]',
          )}
        >
          {search?.body}
          {!search?.isSearching && (
            <>
              <WaysToExplore onLocate={onLocate} />
              <DonationCard />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** The blue card (4852:35399): two ways in, the second one a tap away. */
function WaysToExplore({ onLocate }: Pick<ExploreCardsProps, 'onLocate'>) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="relative isolate flex flex-col gap-4 overflow-clip bg-card-jeep-fill p-4 shadow-route-card-fill"
    >
      <CardBlob />
      <h2 id={headingId} className="text-lg/6.5 font-bold">
        Ways to explore our app
      </h2>
      <p className="flex items-start gap-2 text-sm/5 font-medium">
        <RouteIcon />
        Tap highlighted route line to show route lists
      </p>
      <button
        type="button"
        onClick={onLocate}
        className="flex items-start gap-2 text-left text-sm/5 font-medium"
      >
        <LocationIcon />
        Turn on location to see routes near you
      </button>
    </section>
  );
}
