import { useEffect, useId, useRef, type ReactNode } from 'react';

import { useTabLoop } from '@/shared/hooks/use-tab-loop';

import { CardTitle, SheetHandle } from '../common/card-title';

interface ToolCardProps {
  title: string;
  testId: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * What a map tool opens (Figma 66:5417 and 66:5551): a card at the tools' left, its foot on
 * theirs; on a phone a sheet over the map's foot, the map still seen and still changing above it.
 * It holds the keyboard while it is open, as a dialog does: it opens on the choice made, or its ✕,
 * and Tab goes round inside it. It may be as tall as the map leaves it, and scrolls past that.
 */
export function ToolCard({ title, testId, onClose, children }: ToolCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const card = cardRef.current;
    const chosen = card?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    (chosen ?? card?.querySelector('button'))?.focus({ preventScroll: true });
  }, []);
  useTabLoop(cardRef, 'button');

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid={testId}
      className={
        'pointer-events-auto absolute flex flex-col gap-4 overflow-y-auto overscroll-contain bg-para-surface-raised font-sn-pro text-para-text-primary shadow-large ' +
        'inset-x-0 bottom-0 max-h-[calc(100%-1rem)] rounded-t-3xl px-4 pt-2 pb-[max(1.5rem,var(--map-safe-bottom,env(safe-area-inset-bottom)))] ' +
        'transition-[translate,scale,opacity] duration-gentle ease-enter motion-reduce:transition-none max-sm:starting:translate-y-full ' +
        'sm:max-tools-foot:bottom-3 sm:right-[calc(4.75rem+env(safe-area-inset-right))] sm:left-auto sm:w-88 sm:rounded-2xl sm:py-4 ' +
        'sm:origin-bottom-right sm:starting:scale-95 sm:starting:opacity-0 ' +
        'tools-foot:bottom-full tools-foot:mb-(--tools-stand) tools-foot:max-h-[calc(var(--tools-foot)-var(--tools-stand)-1rem)] ' +
        'tools-foot:@float:bottom-0 tools-foot:@float:max-h-[calc(100%-var(--tools-stand)-1rem)]'
      }
    >
      <div className="flex flex-col gap-4">
        <SheetHandle />
        <CardTitle id={titleId} title={title} onClose={onClose} />
      </div>
      {children}
    </div>
  );
}
