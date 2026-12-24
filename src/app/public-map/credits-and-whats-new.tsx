import { openWhatsNew, WhatsNewLayer, WhatsNewRow } from '@/features/published-map';
import { MapCreditsSheet } from '@/features/routes/map/map-credits-sheet';

import type { PublicMapCredits } from './use-public-map-credits';

interface CreditsAndWhatsNewProps {
  credits: PublicMapCredits;
  /** The changelog page's address is the one shown (useIsWhatsNewOpen). */
  isWhatsNewOpen: boolean;
}

/**
 * The map's credits' sheet, with What's new as its first row on the public map (Figma "Proposal:
 * Update dialog", way in 1), and the changelog page over the whole page. The row slides the sheet
 * away as the page opens over it, the focus going to the layers button, and Back finds it there;
 * Back from a link to the page finds the map's title, as that button takes no focus until the map
 * has loaded.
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
      <WhatsNewLayer isOpen={isWhatsNewOpen} fallbackOpener={credits.titleRef} />
    </>
  );
}
