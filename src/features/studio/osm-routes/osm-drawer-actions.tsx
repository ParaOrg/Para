import { useEffect, useState } from 'react';

import { Button } from '@/design-system/primitives/button';
import { ButtonLink } from '@/design-system/primitives/button-link';

import { ExternalLinkIcon, LinkIcon } from './osm-drawer-icons';
import { PlusIcon } from './osm-table-icons';
import { osmStartAddress } from './use-osm-start-from-address';
import { goToStudioAddress } from '../maps/studio-view';

interface OsmDrawerActionsProps {
  routeId: number;
}

type CopyState = 'idle' | 'copied' | 'failed';

const COPY_LABELS: Record<CopyState, string> = {
  idle: 'Copy link',
  copied: 'Link copied',
  failed: 'Couldn’t copy the link',
};

/** How long "Link copied" stays before it reads "Copy link" again. */
const COPIED_MS = 2000;

/** The studio's link to this route on the OSM routes page, its drawer open. */
function studioRouteLink(routeId: number): string {
  return `${window.location.origin}/studio/?view=osm-routes&route=${routeId}`;
}

/**
 * The drawer's three actions (4998:3579): start a Para route from this one on the Playground,
 * open its relation on osm.org in a new tab, and copy the studio's link to it.
 */
export function OsmDrawerActions({ routeId }: OsmDrawerActionsProps) {
  const [copy, setCopy] = useState<CopyState>('idle');

  useEffect(() => {
    if (copy === 'idle') return;
    const timer = window.setTimeout(() => setCopy('idle'), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copy]);

  const handleCopy = () => {
    // Inside a promise, so a browser with no clipboard (an insecure page) fails as a refusal does.
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(studioRouteLink(routeId)))
      .then(
        () => setCopy('copied'),
        () => setCopy('failed'),
      );
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="primary"
        size="small"
        label="Start a Para route from it"
        firstIcon={<PlusIcon />}
        onClick={() => goToStudioAddress(osmStartAddress(routeId))}
      />
      <ButtonLink
        variant="secondary"
        size="small"
        label="Open in OSM"
        lastIcon={<ExternalLinkIcon />}
        href={`https://www.openstreetmap.org/relation/${routeId}`}
        target="_blank"
        rel="noreferrer"
      />
      <Button
        variant="plain"
        size="small"
        label={COPY_LABELS[copy]}
        lastIcon={<LinkIcon />}
        onClick={handleCopy}
      />
      <span role="status" className="sr-only">
        {copy === 'idle' ? '' : COPY_LABELS[copy]}
      </span>
    </div>
  );
}
