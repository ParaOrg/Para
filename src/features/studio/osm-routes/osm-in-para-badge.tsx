import { cn } from '@/shared/utils/cn';

import { InParaCheckIcon } from './osm-table-icons';
import type { InPara } from './osm-table-query';
import { statusClasses, type StatusTone } from '../panels/status-look';

interface OsmInParaBadgeProps {
  /** Figma's "In Para" property: Yes or No. */
  inPara: InPara;
}

const TONE = { yes: 'success', no: 'neutral' } satisfies Record<InPara, StatusTone>;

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
    <span className={cn('inline-flex shrink-0 items-center gap-1', statusClasses(TONE[inPara]))}>
      {inPara === 'yes' && (
        <span aria-hidden className="size-3.5 *:size-full">
          <InParaCheckIcon />
        </span>
      )}
      {LABEL[inPara]}
    </span>
  );
}
