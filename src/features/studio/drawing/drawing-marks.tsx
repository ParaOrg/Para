import type { ComponentProps } from 'react';

import { DrawingEndFlags } from './drawing-end-flags';
import { EntryPointMarks } from './entry-point-marks';
import type { Drawing } from './use-drawing';

type DrawingMarksProps = Omit<ComponentProps<typeof DrawingEndFlags>, 'draw'> & { draw: Drawing };

/** What stands on the map beside the drawing itself: a route's ends, a station's entry points. */
export function DrawingMarks({ map, draw, starts, target }: DrawingMarksProps) {
  return (
    <>
      <DrawingEndFlags map={map} draw={draw} starts={starts} target={target} />
      <EntryPointMarks map={map} draw={draw} />
    </>
  );
}
