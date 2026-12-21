import { ButtonLink } from '@/design-system/primitives/button-link';
import type { LngLat } from '@/shared/utils/geo';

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
 * phone's own maps app for a real walking path, since Para's walks are straight lines (mapsAppLink:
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

/**
 * The proposal's placeholder external link (frame 11, "Placeholder icon/external link"), until the
 * owner draws one into the Icons page: a 24 square, its strokes 1.75 wide, in currentColor.
 */
// TODO: import the studio search's ExternalLinkIcon instead, once commuter search 02 (#1612) has
// moved search-icons.tsx to routes/search; this page cannot import the studio.
function ExternalLinkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g transform="translate(3.125 3.125)">
        <path d="M10.875 0.875H16.875V6.875" />
        <path d="M16.875 0.875L7.875 9.875" />
        <path d="M14.875 10.875V15.875C14.875 16.4273 14.4273 16.875 13.875 16.875H1.875C1.32272 16.875 0.875 16.4273 0.875 15.875V3.875C0.875 3.32272 1.32272 2.875 1.875 2.875H6.875" />
      </g>
    </svg>
  );
}
