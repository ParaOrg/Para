import type { PublicationSubject } from '../data/publication';

interface WaitingNoteProps {
  status: PublicationSubject['status'];
  /** It is on the map beside the panel. */
  isShown: boolean;
  onShowCommuters: () => void;
}

/** What the map beside the panel shows of the chosen one, and the way back to the commuters' own. */
export function WaitingNote({ status, isShown, onShowCommuters }: WaitingNoteProps) {
  const when =
    status === 'approved' ? 'Commuters see it from tonight.' : 'Commuters see it until tonight.';
  return (
    <div className="flex flex-col items-start gap-1 px-2 text-sm/5 text-para-text-secondary">
      <p role="status">
        {when}{' '}
        {isShown ? 'Shown here on the studio’s map.' : 'It has nothing to show on the map yet.'}
      </p>
      {isShown && (
        <button
          type="button"
          onClick={(event) => {
            // This button goes with the note: its row keeps the focus.
            event.currentTarget.closest('li')?.querySelector('button')?.focus();
            onShowCommuters();
          }}
          className="rounded-sm font-semibold text-para-text-action hover:underline"
        >
          Back to the commuters’ map
        </button>
      )}
    </div>
  );
}
