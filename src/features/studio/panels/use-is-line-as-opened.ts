import { useState } from 'react';

import type { Drawing } from '../drawing/use-drawing';

/**
 * Whether the drawing's line is still as it first came in, for its route and direction, or its
 * outline, for its hotspot. Kept outside the form, which starts again when the draft's read lands:
 * a line moved before that is a change all the same.
 */
export function useIsLineAsOpened(
  draw: Pick<Drawing, 'drawing' | 'area' | 'target' | 'controlPoints'>,
): boolean {
  const lineKey = draw.area
    ? `hotspot:${draw.area.hotspotId ?? 'new'}`
    : `${draw.target.routeId}:${draw.target.directionId}`;
  const lineNow = JSON.stringify(draw.controlPoints);
  const [opened, setOpened] = useState<{ key: string; line: string } | null>(null);
  if (draw.drawing && draw.controlPoints.length > 0 && opened?.key !== lineKey)
    setOpened({ key: lineKey, line: lineNow });
  return opened?.key === lineKey && opened.line === lineNow;
}
