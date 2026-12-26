import { NOTE_ACTION, STRIP_NOTE } from './draw-toolbar-look';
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
    <div data-testid="router-note" className={STRIP_NOTE}>
      {note.text}
      {note.retry.length > 0 && (
        <button type="button" onClick={handleRetry} className={NOTE_ACTION}>
          Try again
        </button>
      )}
    </div>
  );
}
