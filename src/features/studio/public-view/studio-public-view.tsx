import { useQueryClient } from '@tanstack/react-query';
import type { MapLibreMap } from 'maplibre-gl';
import { useMemo, useRef, useState } from 'react';

import type { SheetHeight } from '@/shared/ui/bottom-sheet';
import { cn } from '@/shared/utils/cn';

import { PublicPanel } from './public-panel';
import { nowState, waitingState } from './publication-states';
import { PublishedNow } from './published-now';
import { nowLine, waitingLine } from './published-words';
import { useKeptFocus } from './use-kept-focus';
import { useReturnFocus } from './use-return-focus';
import { WaitingList, waitingKey } from './waiting-list';
import { WaitingNote } from './waiting-note';
import { WaitingOnMap } from './waiting-on-map';
import { waitingPlace, type OnMap } from './waiting-place';
import { useFold } from '../common/use-fold';
import { reviewKeys } from '../data/review-keys';
import { usePublicationQuery } from '../data/use-review-query';

interface StudioPublicViewProps extends OnMap {
  /** The studio's own map, which shows a chosen waiting one; null while it loads. */
  map: MapLibreMap | null;
  /** Whether the studio's map is being looked at in place of the commuters'. */
  onLook: (isLooking: boolean) => void;
}

/** A phone's sheet as Figma opens it (73:1298), the map in sight over it. */
const OPENS_AT = 0.48;

/**
 * The commuters' own page, as it is now, beside what the studio says about it (Figma page L): when
 * it was published, how much is on it, and what waits for tonight's publish. A waiting one is not
 * on that page, so choosing it shows it on the studio's map in the page's place.
 */
export function StudioPublicView({ map, directions, hotspots, onLook }: StudioPublicViewProps) {
  const client = useQueryClient();
  const query = usePublicationQuery();
  const [version, setVersion] = useState(0);
  const [isReloading, setIsReloading] = useState(false);
  const [isWaitingOpen, setIsWaitingOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [snap, setSnap] = useState<SheetHeight['snap']>(OPENS_AT);
  const nowRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const fold = useFold();
  const waitingLinkRef = useReturnFocus<HTMLButtonElement>(isWaitingOpen);
  useKeptFocus(query.isPending, isWaitingOpen ? panelRef : nowRef);

  const publication = query.data;
  const subject = publication?.waiting.find((waiting) => waitingKey(waiting) === chosen);
  // The same place for as long as it is chosen: the map draws it once, and the camera goes once.
  const place = useMemo(
    () =>
      subject && publication
        ? waitingPlace(subject, { directions, hotspots }, publication.published)
        : null,
    [subject, publication, directions, hotspots],
  );
  const isShown = map !== null && place !== null;

  // The list is read against the published index, so a reload reads both again.
  const handleReload = async () => {
    setVersion((value) => value + 1);
    setIsReloading(true);
    await client.invalidateQueries({ queryKey: reviewKeys.publication() });
    setIsReloading(false);
  };
  const handleBack = () => {
    setIsWaitingOpen(false);
    setChosen(null);
  };
  const height = { snap, onSnap: setSnap };
  const publishedNow = nowState(query);
  const waitingNow = waitingState(query);

  return (
    <section
      aria-label="Published public view"
      data-dock-host
      data-public-look={isShown || undefined}
      className="pointer-events-none absolute inset-0 *:pointer-events-auto"
    >
      <div
        className={cn('absolute inset-0 z-5 bg-para-surface-page', isShown && 'invisible')}
        inert={isShown}
      >
        <iframe
          key={version}
          src="/?studio-public=1"
          title="Published Para public map"
          className={cn(
            // Beside the panel, not under it: the page has its own search and cards there. A phone has
            // no room beside, so the page keeps its size and the sheet is pulled down off it.
            'absolute inset-y-0 right-0 size-full border-0',
            !fold.isFolded && '@wide:w-[calc(100%-21.5rem)] @float:w-[calc(100%-26rem)]',
          )}
        />
      </div>
      <PublicPanel
        ref={nowRef}
        title="What commuters see now"
        smallLine={nowLine(publishedNow)}
        hidden={isWaitingOpen}
        fold={fold}
        height={height}
      >
        <PublishedNow
          state={publishedNow}
          isReloading={isReloading}
          onReload={() => void handleReload()}
          onOpenWaiting={() => setIsWaitingOpen(true)}
          waitingLinkRef={waitingLinkRef}
        />
      </PublicPanel>
      {isWaitingOpen && (
        <PublicPanel
          ref={panelRef}
          title="Waiting for tonight’s publish"
          smallLine={waitingLine(waitingNow)}
          onBack={handleBack}
          fold={fold}
          height={height}
        >
          <WaitingList
            state={waitingNow}
            chosen={chosen}
            onChoose={(next) =>
              setChosen((now) => (now === waitingKey(next) ? null : waitingKey(next)))
            }
            chosenNote={
              subject && (
                <WaitingNote
                  status={subject.status}
                  isShown={isShown}
                  onShowCommuters={() => setChosen(null)}
                />
              )
            }
          />
        </PublicPanel>
      )}
      {map && place && (
        <WaitingOnMap map={map} place={place} panelRef={panelRef} snap={snap} onLook={onLook} />
      )}
    </section>
  );
}
