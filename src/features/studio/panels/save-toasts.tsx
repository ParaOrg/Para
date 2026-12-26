import { Toast, type ToastKind } from './toast';

/** The workshop's one toast: what a save, a publish or a problem says. */
export interface SaveToast {
  kind: ToastKind;
  text: string;
}

interface SaveToastsProps {
  toast: SaveToast | null;
  onDismiss: () => void;
}

/**
 * The toast the workshop holds: what a save, a publish or an unpublish says, or a problem. It
 * shows while drawing too: a follow refused, a save that failed. A success goes in a region that is
 * always there, so a screen reader hears it.
 */
export function SaveToasts({ toast, onDismiss }: SaveToastsProps) {
  const shown = toast && (
    <Toast kind={toast.kind} onDismiss={onDismiss}>
      {toast.text}
    </Toast>
  );
  return (
    <>
      <div role="status">{toast?.kind === 'success' && shown}</div>
      {toast?.kind === 'problem' && shown}
    </>
  );
}
