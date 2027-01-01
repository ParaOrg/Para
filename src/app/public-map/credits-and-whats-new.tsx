import { useState } from 'react';

import { openWhatsNew, WhatsNewLayer, WhatsNewRow } from '@/features/published-map';
import { MapCreditsSheet } from '@/features/routes/map/map-credits-sheet';

import { UsageCountsBox } from './lazy-parts';
import { usageChoice } from './usage-counts/usage-choice';
import { chooseUsageCounts } from './usage-counts/usage-counts';
import type { PublicMapCredits } from './use-public-map-credits';

interface CreditsAndWhatsNewProps {
  credits: PublicMapCredits;
  /** The changelog page's address is the one shown (useIsWhatsNewOpen). */
  isWhatsNewOpen: boolean;
}

/** The usage counts' switch, as it stands each time the sheet opens. */
function UsageCounts() {
  const [choice, setChoice] = useState(usageChoice);
  const handleChoose = (next: 'on' | 'off') => {
    chooseUsageCounts(next);
    setChoice(next);
  };
  // TODO: privacyHref, once the privacy policy has a page (.scratch/launch-v1/issues/02).
  return <UsageCountsBox choice={choice} onChoose={handleChoose} />;
}

/**
 * The map's credits' sheet, with What's new as its first row on the public map (Figma "Proposal:
 * Update dialog", way in 1) and the usage counts' switch under it, and the changelog page over the whole page. The row slides the sheet
 * away as the page opens over it, the focus going to the layers button, and Back finds it there;
 * Back from a link to the page finds the map's title, as that button takes no focus until the map
 * has loaded.
 */
export function CreditsAndWhatsNew({ credits, isWhatsNewOpen }: CreditsAndWhatsNewProps) {
  return (
    <>
      <MapCreditsSheet credits={credits}>
        {(closeSheet) => (
          <div className="flex flex-col gap-2">
            <WhatsNewRow
              onOpen={() => {
                closeSheet();
                openWhatsNew(credits.buttonRef.current);
              }}
            />
            <UsageCounts />
          </div>
        )}
      </MapCreditsSheet>
      <WhatsNewLayer isOpen={isWhatsNewOpen} fallbackOpener={credits.titleRef} />
    </>
  );
}
