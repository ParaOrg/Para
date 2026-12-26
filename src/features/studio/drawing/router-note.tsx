import type { RouterNote as RouterNoteWords } from './router-misses';
import type { Drawing } from './use-drawing';

interface RouterNoteProps {
  draw: Pick<Drawing, 'setStretches'>;
  note: RouterNoteWords;
}

/** In the hint's place: why the router's stretch is straight, and its Try again when that can help. */
export function RouterNote({ draw, note }: RouterNoteProps) {
  const handleRetry = () => void draw.setStretches(note.retry, 'snapped');
  return (
    <div
      data-testid="router-note"
      className="flex min-h-10 items-center gap-2.5 rounded-full bg-bg-fill-inverse px-4.5 py-1 font-sn-pro text-sm/5 font-medium text-text-on-fill"
    >
      {note.text}
      {note.retry.length > 0 && (
        <button
          type="button"
          onClick={handleRetry}
          className="pointer-events-auto -mr-3 shrink-0 rounded-full px-3 py-1 font-semibold underline underline-offset-2 hover:bg-white/10"
        >
          Try again
        </button>
      )}
    </div>
  );
}
