import type { ReactNode } from 'react';

import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { cn } from '@/shared/utils/cn';

/** Something done, or something that went wrong. */
export type ToastKind = 'success' | 'problem';

const KIND_LOOK: Record<ToastKind, string> = {
  success: 'bg-para-surface-inverse text-para-text-inverse',
  problem: 'bg-para-status-danger text-para-text-primary',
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
 * problem wears the pale red and the alert icon and is announced as an alert; a success is
 * announced by the status region SaveToasts keeps on the page.
 */
export function Toast({ kind, children, onDismiss }: ToastProps) {
  return (
    <div
      role={kind === 'problem' ? 'alert' : undefined}
      data-testid="toast"
      className={cn(
        'absolute bottom-24 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-2.5 font-sn-pro text-base/6 font-medium shadow-large',
        'max-sm:inset-x-4 max-sm:top-[calc(4rem+var(--map-safe-top))] max-sm:bottom-auto max-sm:translate-x-0 max-sm:flex-wrap max-sm:py-3',
        KIND_LOOK[kind],
      )}
    >
      {kind === 'problem' && (
        <span aria-hidden className="size-5 shrink-0 text-para-text-danger *:size-full">
          <AlertCircleIcon />
        </span>
      )}
      <span className="max-sm:min-w-0 max-sm:flex-1">{children}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss">
        ✕
      </button>
    </div>
  );
}
