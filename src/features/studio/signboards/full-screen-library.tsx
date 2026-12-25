import { useModalDialog } from '@/shared/hooks/use-modal-dialog';

import { SignboardLibrary, type SignboardLibraryProps } from './signboard-library';

/**
 * The library over the whole screen on a phone: a modal, so the map and the trip card under it are
 * out of reach. Escape, and Android's Back, go one screen back.
 */
export function FullScreenLibrary(props: Omit<SignboardLibraryProps, 'map'>) {
  const dialogRef = useModalDialog({ isSelfFocused: true });
  const { back, close } = props.library;
  return (
    <dialog
      ref={dialogRef}
      aria-label="Signboards"
      onCancel={(event) => {
        // A file picker closed with nothing picked cancels too, from its own input.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        back();
      }}
      // Closed by the browser itself, which may not be held open twice: the library goes with it.
      // Open again by the time this is heard, it was an effect run twice (StrictMode).
      onClose={(event) => {
        if (event.target === event.currentTarget && !event.currentTarget.open) close();
      }}
      onKeyDown={(event) => {
        // The trip's sheet, under the page, answers Escape at the document: not this one.
        if (event.key === 'Escape') event.stopPropagation();
      }}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none bg-bg-surface"
    >
      <SignboardLibrary {...props} map={null} />
    </dialog>
  );
}
