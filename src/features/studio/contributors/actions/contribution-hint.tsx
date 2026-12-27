import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

import { PanelNote } from '../../common/panel-note';
import { LINE_SOURCE_HINT } from '../../drawing/draw-toolbar-look';

interface ContributionHintProps {
  onForget: () => void;
}

/** A phone's sheet of names leaves the map just room for the box. */
const DETAILS_ON_A_PHONE = 'in-[[data-hotspot-drawing=details]]:max-sm:hidden';

/** Over the Playground while a hintuan's box came from a recording: what to do, and what is kept of it. */
export function ContributionHint({ onForget }: ContributionHintProps) {
  return (
    <section
      aria-label="From a recording"
      className={cn(LINE_SOURCE_HINT, 'items-start font-sn-pro', DETAILS_ON_A_PHONE)}
    >
      <PanelNote tone="info">
        Shape the box, then press Done. The recordings with a hinto inside it are recorded.
      </PanelNote>
      <Button variant="secondary" size="small" label="Not from a recording" onClick={onForget} />
    </section>
  );
}
