import { openWhatsNew, WhatsNewLayer, WhatsNewRow } from '@/features/published-map';
import { MapCreditsSheet } from '@/features/routes/map/map-credits-sheet';
import type { MapCredits } from '@/features/routes/map/use-map-credits';

interface CreditsAndWhatsNewProps {
  credits: MapCredits;
  /** The changelog page's address is the one shown (useIsWhatsNewOpen). */
  isWhatsNewOpen: boolean;
}

/**
 * The map's ⓘ sheet, with What's new as its first row on the public map (Figma "Proposal: Update
 * dialog", way in 1), and the changelog page over the whole page. The row slides the sheet away
 * as the page opens over it, the focus going to the ⓘ, and Back finds it there.
 */
export function CreditsAndWhatsNew({ credits, isWhatsNewOpen }: CreditsAndWhatsNewProps) {
  return (
    <>
      <MapCreditsSheet credits={credits}>
        {(closeSheet) => (
          <WhatsNewRow
            onOpen={() => {
              closeSheet();
              openWhatsNew(credits.buttonRef.current);
            }}
          />
        )}
      </MapCreditsSheet>
      <WhatsNewLayer isOpen={isWhatsNewOpen} fallbackOpener={credits.buttonRef} />
    </>
  );
}
