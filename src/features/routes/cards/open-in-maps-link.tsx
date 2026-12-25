import { ButtonLink } from '@/design-system/primitives/button-link';
import type { LngLat } from '@/shared/utils/geo';

import { ExternalLinkIcon } from './external-link-icon';
import { mapsAppLink, mapsPlatformOf, type MapsPlatform } from '../model/maps-app-link';

interface OpenInMapsLinkProps {
  /** Where the walk to board starts: the commuter, or the start they picked. */
  from: LngLat;
  /** The hintuan where the ride is boarded. */
  to: LngLat;
  /** Its name, for the maps app's pin. */
  toName: string;
  /** The phone's kind; read from the browser when not given. Stories give it. */
  platform?: MapsPlatform;
}

/**
 * "Open in your maps app" on Go here's trip card (frame 11): the walk to board handed to the
 * phone's own maps app for a real walking path: Para's own walk may be a straight line (mapsAppLink:
 * Android's `geo:`, Apple Maps on an iPhone, openstreetmap.org on a computer, never Google). A
 * link, as it leaves the page; the web's directions open in a tab of their own. It fills the row
 * it sits in, as frame 11 draws it.
 */
export function OpenInMapsLink({ from, to, toName, platform }: OpenInMapsLinkProps) {
  const platformShown = platform ?? mapsPlatformOf(navigator.userAgent);
  const isWeb = platformShown === 'desktop';
  return (
    <div className="flex flex-col">
      <ButtonLink
        variant="secondary"
        href={mapsAppLink(platformShown, from, to, toName)}
        label="Open in your maps app"
        firstIcon={<ExternalLinkIcon />}
        target={isWeb ? '_blank' : undefined}
        rel={isWeb ? 'noopener noreferrer' : undefined}
      />
    </div>
  );
}
