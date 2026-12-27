import { useId } from 'react';

import { ChevronDownIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import { useBabaanGuideFold } from './babaan-guide-fold';
import { BabaanGuideSteps } from './babaan-guide-steps';

/**
 * How to draw a new route's last stop, its babaan (the studio's Figma, E9), under the route's
 * fields, open until the editor folds it: its heading is the fold, a disclosure button, and the
 * fold is kept per browser (babaan-guide-fold.ts).
 */
export function BabaanGuide() {
  const bodyId = useId();
  const [isFolded, setFolded] = useBabaanGuideFold();

  return (
    <section aria-labelledby={`${bodyId}-heading`} className="flex flex-col gap-3">
      <h3 id={`${bodyId}-heading`} className="text-base/6 font-bold text-para-text-primary">
        <button
          type="button"
          aria-expanded={!isFolded}
          aria-controls={bodyId}
          onClick={() => setFolded(!isFolded)}
          className="flex w-full items-center justify-between gap-2 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-para-border-focus"
        >
          Drawing the last stop (babaan)
          <span
            aria-hidden
            className={cn(
              'flex size-5 shrink-0 text-para-icon-secondary *:size-full',
              !isFolded && 'rotate-180',
            )}
          >
            <ChevronDownIcon />
          </span>
        </button>
      </h3>
      <div id={bodyId} hidden={isFolded} className="flex flex-col gap-3">
        <BabaanGuideSteps />
      </div>
    </section>
  );
}
