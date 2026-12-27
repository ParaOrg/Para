import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

import { DrawHeader } from './draw-header';
import { extendWords } from './form-small-words';
import { PanelChoice } from './panel-choice';
import { RouteFormFrame } from './route-form-frame';
import { RouteSign } from '../common/map-signs';
import { SheetBar } from '../common/sheet-bar';
import { SheetBody } from '../common/sheet-body';
import { SheetGrip } from '../common/sheet-grip';
import { keepOptions, type ExtendEnds } from '../drawing/extend-words';
import { distanceAlong } from '../drawing/point-places';
import type { Drawing } from '../drawing/use-drawing';

interface ExtendPanelProps {
  draw: Pick<Drawing, 'picking' | 'keep' | 'showPart' | 'cancel' | 'focusMap'>;
  /** The direction being extended: where it runs, for its name and the Keep buttons' words. */
  ends: ExtendEnds | null;
  isPhone: boolean;
}

/**
 * Extend, before anything is drawn (the studio's Figma, D9): the line the new route leaves, and
 * once a spot on it is picked, which part of it the new route keeps. The part whose button is
 * pointed at is the one shown on the map.
 */
export function ExtendPanel({ draw, ends, isPhone }: ExtendPanelProps) {
  const headingId = useId();
  const whichId = useId();
  const hasSpot = !!draw.picking?.spot;
  const small = extendWords(ends, hasSpot);
  // The button pressed goes with the panel: the map, which the drawing goes on over, has the focus.
  const handleKeep = (part: 'start' | 'end') => {
    draw.keep(part);
    queueMicrotask(draw.focusMap);
  };
  return (
    <RouteFormFrame step="drawing" isPhone={isPhone}>
      <SheetBar title={small.title} detail={small.line} />
      {isPhone && (
        <SheetBody>
          <SheetGrip hasFull={false} />
        </SheetBody>
      )}
      <section
        aria-labelledby={headingId}
        data-testid="extend-panel"
        className={cn(
          'flex min-h-0 flex-col gap-6 overflow-y-auto',
          isPhone ? 'px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]' : 'p-4 lg:p-5',
        )}
      >
        <DrawHeader
          id={headingId}
          title="Extend a route"
          length={null}
          isPhone={isPhone}
          onClose={draw.cancel}
        />
        <SheetBody>
          {hasSpot ? (
            <div role="group" aria-labelledby={whichId} className="flex shrink-0 flex-col gap-2">
              <h3 id={whichId} className="text-sm/5 font-semibold">
                Which part to keep
              </h3>
              {keepOptions(ends).map(({ part, label, hint }) => (
                <PanelChoice
                  key={part}
                  icon={<RouteSign />}
                  title={label}
                  description={hint}
                  onClick={() => handleKeep(part)}
                  onPointedChange={(isPointed) => draw.showPart(isPointed ? part : null)}
                  data-testid={`keep-${part}`}
                />
              ))}
            </div>
          ) : (
            ends && (
              <div className="flex shrink-0 flex-col">
                <p className="text-base/6 font-bold">{`${ends.from} to ${ends.to}`}</p>
                <p className="text-sm/5 text-para-text-secondary">
                  {`${distanceAlong(ends.metres)} · ${ends.mode}`}
                </p>
              </div>
            )
          )}
          <Button variant="secondary" label="Stop extending" onClick={draw.cancel} />
        </SheetBody>
      </section>
    </RouteFormFrame>
  );
}
