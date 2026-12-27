import { use } from 'react';

import { lineBetween } from './drawing-title';
import type { DrawnLine } from './drawn-line-sections';
import { drawnWords } from './form-small-words';
import { LineSourceContext } from './line-source-context';
import { SheetBar } from '../common/sheet-bar';

interface DrawingBarProps {
  draw: Pick<DrawnLine, 'controlPoints'>;
  /** The places its ends reach, by name. */
  start: string | null;
  end: string | null;
  isLoop: boolean;
}

/** The small bar of a line being drawn: its points and where it runs, or the places to check in it. */
export function DrawingBar({ draw, start, end, isLoop }: DrawingBarProps) {
  const { title, line } = drawnWords({
    points: draw.controlPoints.length,
    between: isLoop ? 'Ikot' : lineBetween(start, end),
    source: use(LineSourceContext)?.toCheck ?? null,
  });
  return <SheetBar title={title} detail={line} />;
}
