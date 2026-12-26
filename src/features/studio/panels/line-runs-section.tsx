import { useId } from 'react';

import { EyeClosedIcon, EyeOpenIcon } from '@/design-system/primitives/field-icons';

import { lineRuns } from '../drawing/line-runs';
import { distanceAlong } from '../drawing/point-places';
import type { Drawing } from '../drawing/use-drawing';

interface LineRunsSectionProps {
  segments: Drawing['segments'];
  /** The stretches drawn by hand are marked on the map. */
  isShown: boolean;
  onShownChange: (isShown: boolean) => void;
}

/** Drawn by hand, in the bar and its key, as the map marks it. */
const BY_HAND = 'bg-orange-10';

/**
 * How much of the line follows the streets and how much is drawn by hand (the studio's Figma, D5): a bar,
 * and the kilometres and share of each. Hide on route takes the marks off the stretches drawn by hand
 * on the map, while there are any.
 */
export function LineRunsSection({ segments, isShown, onShownChange }: LineRunsSectionProps) {
  const headingId = useId();
  const runs = lineRuns(segments);
  if (runs.streetsM + runs.byHandM === 0) return null;
  return (
    <section
      aria-labelledby={headingId}
      data-testid="line-runs"
      className="flex shrink-0 flex-col gap-3 font-sn-pro"
    >
      <div className="flex items-center justify-between">
        <h3 id={headingId} className="text-sm/5 font-semibold text-para-text-primary">
          How the line runs
        </h3>
        {runs.byHandM > 0 && (
          <button
            type="button"
            aria-pressed={isShown}
            onClick={() => onShownChange(!isShown)}
            className="-my-2 flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm/5 font-medium text-para-text-primary hover:bg-para-surface-hover"
          >
            <span aria-hidden className="size-4 text-para-icon-action *:size-full">
              {isShown ? <EyeClosedIcon /> : <EyeOpenIcon />}
            </span>
            {isShown ? 'Hide on route' : 'Show on route'}
          </button>
        )}
      </div>
      <div aria-hidden className="flex h-2 gap-0.5 *:rounded-full">
        {runs.streetsM > 0 && <span className="bg-blue-9" style={{ flexGrow: runs.streetsM }} />}
        {runs.byHandM > 0 && <span className={BY_HAND} style={{ flexGrow: runs.byHandM }} />}
      </div>
      <dl className="flex flex-col gap-2">
        <Run
          swatch="bg-blue-9"
          label="Follows the streets"
          metres={runs.streetsM}
          percent={runs.streetsPercent}
        />
        <Run
          swatch={BY_HAND}
          label="Drawn by hand"
          metres={runs.byHandM}
          percent={runs.byHandPercent}
        />
      </dl>
    </section>
  );
}

interface RunProps {
  swatch: string;
  label: string;
  metres: number;
  percent: number;
}

function Run({ swatch, label, metres, percent }: RunProps) {
  return (
    <div className="flex items-center gap-2 text-sm/5">
      <span aria-hidden className={`size-3 shrink-0 rounded-sm ${swatch}`} />
      <dt className="flex-1 text-para-text-primary">{label}</dt>
      <dd className="text-para-text-primary">
        {metres > 0 ? `${distanceAlong(metres)} · ${percent}%` : 'None'}
      </dd>
    </div>
  );
}
