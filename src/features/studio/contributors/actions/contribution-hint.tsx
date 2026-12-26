import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

import type { ContributionSource } from './contribution-start';
import { LINE_SOURCE_HINT } from '../../drawing/draw-toolbar-look';

interface ContributionHintProps {
  source: ContributionSource;
  onForget: () => void;
}

/** A phone's sheet of names leaves the map just room for the box. */
const DETAILS_ON_A_PHONE = 'in-[[data-hotspot-drawing=details]]:max-sm:hidden';

/**
 * Over the Playground while a drawing came from a recording: what it is, and the
 * names its phone gave the ends as hints for choosing the route and direction.
 */
export function ContributionHint({ source, onForget }: ContributionHintProps) {
  return (
    <section aria-label="From a recording" className={cn(LINE_SOURCE_HINT, DETAILS_ON_A_PHONE)}>
      {source.kind === 'direction' ? (
        <>
          <h2 className="text-base font-bold text-content-primary">A recording&apos;s line</h2>
          {source.names && (
            <>
              <p>Start: {source.names.start || 'not given'}</p>
              <p>End: {source.names.end || 'not given'}</p>
            </>
          )}
          <p>Press Done, then pick its route and direction, or a new route by its two ends.</p>
        </>
      ) : (
        <>
          <h2 className="text-base font-bold text-content-primary">A hintuan from a hinto</h2>
          <p>Shape the box, then press Done. The recordings with a hinto inside it are recorded.</p>
        </>
      )}
      <Button variant="secondary" label="Not from a recording" onClick={onForget} />
    </section>
  );
}
