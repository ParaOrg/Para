import { cn } from '@/shared/utils/cn';

import type { InParaState } from './osm-in-para';
import { InParaCheckIcon, NotInParaIcon } from './osm-table-icons';
import type { InPara } from './osm-table-query';
import { statusClasses, type StatusTone } from '../common/status-look';

interface OsmInParaBadgeProps {
  inPara: InPara;
}

const TONE = { yes: 'success', no: 'neutral' } satisfies Record<InPara, StatusTone>;

const LABEL = {
  yes: 'In Para',
  no: 'Not in Para',
} satisfies Record<InPara, string>;

/**
 * Whether an OSM route is already drawn in Para (Figma 71:9): green with a tick when it is, grey
 * with a line when not. The words say it, not the colour alone.
 */
export function OsmInParaBadge({ inPara }: OsmInParaBadgeProps) {
  return (
    <span
      className={cn('inline-flex shrink-0 items-center gap-1 pl-1.5', statusClasses(TONE[inPara]))}
    >
      <span aria-hidden className="size-3.5 *:size-full">
        {inPara === 'yes' ? <InParaCheckIcon /> : <NotInParaIcon />}
      </span>
      {LABEL[inPara]}
    </span>
  );
}

interface OsmInParaMarkProps {
  inPara: InParaState;
}

/** The badge in a list: a grey bar while the links are read, or a dash if they could not be. */
export function OsmInParaMark({ inPara }: OsmInParaMarkProps) {
  if (inPara === 'loading') {
    return (
      <span className="block h-2.5 w-16 rounded-full bg-para-surface-sunken motion-safe:animate-pulse">
        <span className="sr-only">Checking</span>
      </span>
    );
  }
  if (inPara === 'unknown') {
    return (
      <span className="text-para-text-secondary">
        <span aria-hidden>—</span>
        <span className="sr-only">Unknown</span>
      </span>
    );
  }
  return <OsmInParaBadge inPara={inPara} />;
}
