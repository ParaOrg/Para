import type { ReactNode } from 'react';

import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

import { noticeClasses } from '../common/status-look';

interface PanelWarningProps {
  text: string;
  /** What it is about, under it: the directions it holds for. */
  children?: ReactNode;
}

/** A warning in a hotspot's sidebar (Figma 5422:3408): the icon says it too, not the colour alone. It never blocks a save. */
export function PanelWarning({ text, children }: PanelWarningProps) {
  return (
    <div className={cn('flex items-start gap-2 text-sm/5', noticeClasses('warning'))}>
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
