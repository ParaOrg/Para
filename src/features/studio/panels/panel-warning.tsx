import type { ReactNode } from 'react';

import { AlertCircleIcon } from '@/design-system/primitives/field-icons';

interface PanelWarningProps {
  text: string;
  /** What it is about, under it: the directions it holds for. */
  children?: ReactNode;
}

/** A warning in a hotspot's sidebar (Figma 5422:3408): the icon says it too, not the colour alone. It never blocks a save. */
export function PanelWarning({ text, children }: PanelWarningProps) {
  return (
    <div className="flex items-start gap-2 rounded-xl-lower bg-special-orange-surface px-3 py-2.5 text-sm/5 text-special-orange-fill">
      <span aria-hidden className="size-4.5 shrink-0">
        <AlertCircleIcon />
      </span>
      <div className="min-w-0 flex-1">
        <p>{text}</p>
        {children}
      </div>
    </div>
  );
}
