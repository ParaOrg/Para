import type { ReactNode } from 'react';

import { StudioIcon } from '../common/studio-icon';

interface PanelWarningProps {
  text: string;
  /** What it is about, under it: the directions it holds for. */
  children?: ReactNode;
}

/**
 * A warning in a hotspot's form (the studio's Figma, G3): the sign says it too, not the colour
 * alone. It never blocks a save. Looks as PanelNote does, but says nothing by itself to a screen
 * reader: what it is about has a status line of its own, in counts.
 */
export function PanelWarning({ text, children }: PanelWarningProps) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-para-surface-sunken px-3 py-2.5 text-sm/5 text-para-text-primary">
      <span aria-hidden className="mt-0.5 size-4 shrink-0 text-para-icon-warning">
        <StudioIcon sign="warning" />
      </span>
      <div className="min-w-0 flex-1">
        <p>{text}</p>
        {children}
      </div>
    </div>
  );
}
