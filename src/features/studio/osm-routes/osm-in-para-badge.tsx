import { cn } from '@/shared/utils/cn';

import { InParaCheckIcon } from './osm-table-icons';
import type { InPara } from './osm-table-query';

interface OsmInParaBadgeProps {
  /** Figma's "In Para" property: Yes or No. */
  inPara: InPara;
}

const SURFACE = {
  yes: 'gap-1 bg-special-green-surface text-special-green-fill',
  no: 'bg-bg-fill-secondary text-text-tertiary',
} satisfies Record<InPara, string>;

const LABEL = {
  yes: 'In Para',
  no: 'Not in Para',
} satisfies Record<InPara, string>;

/**
 * Whether an OSM route is already drawn in Para (Figma's InParaBadge, 4995:2760): green with a
 * check when it is, grey when not. The words say it, not the colour alone.
 */
export function OsmInParaBadge({ inPara }: OsmInParaBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2 py-0.75 text-xs/4 font-semibold whitespace-nowrap',
        SURFACE[inPara],
      )}
    >
      {inPara === 'yes' && (
        <span aria-hidden className="size-3 *:size-full">
          <InParaCheckIcon />
        </span>
      )}
      {LABEL[inPara]}
    </span>
  );
}
