import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

/** Something done, or something that went wrong. */
export type ToastKind = 'success' | 'problem';

const KIND_LOOK: Record<ToastKind, string> = {
  success: 'bg-bg-fill-inverse text-text-on-fill',
  problem: 'bg-error-surface text-content-inverse',
};

interface ToastProps {
  kind: ToastKind;
  children: ReactNode;
  onDismiss: () => void;
}

/**
 * The studio's one toast, over the bottom of the map — at the top on a
 * phone, where the New buttons and the drawing's bars fill the foot of the
 * screen, as wide as the screen and wrapping. One slot — the workshop shows
 * one toast at a time, the newest (Workshop, through SaveToasts), so toasts
 * never stack in one place without clearing each other. Only a
 * problem wears the error red and is announced as an alert; a success is
 * announced by the status region SaveToasts keeps on the page.
 */
export function Toast({ kind, children, onDismiss }: ToastProps) {
  return (
    <div
      role={kind === 'problem' ? 'alert' : undefined}
      data-testid="toast"
      className={cn(
        'absolute bottom-24 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-full px-4 py-2 text-sm shadow-lg',
        'max-sm:inset-x-4 max-sm:top-[calc(4rem+var(--map-safe-top))] max-sm:bottom-auto max-sm:translate-x-0 max-sm:flex-wrap max-sm:rounded-2xl max-sm:py-3',
        KIND_LOOK[kind],
      )}
    >
      <span className="max-sm:min-w-0 max-sm:flex-1">{children}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss">
        ✕
      </button>
    </div>
  );
}
