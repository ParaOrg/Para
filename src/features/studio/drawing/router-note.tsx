import { NOTE_ACTION, STRIP_NOTE } from './draw-toolbar-look';
import type { RouterNote as RouterNoteWords } from './router-misses';
import type { Drawing } from './use-drawing';
import { WarningSign } from '../common/map-signs';

interface RouterNoteProps {
  draw: Pick<Drawing, 'setStretches'>;
  note: RouterNoteWords;
}

/** In the hint's place: why the router's stretch is straight, and its Try again. */
export function RouterNote({ draw, note }: RouterNoteProps) {
  const handleRetry = () => void draw.setStretches(note.retry, 'snapped');
  return (
    <div data-testid="router-note" className={STRIP_NOTE}>
      <span aria-hidden className="size-4.5 shrink-0 *:size-full">
        <WarningSign />
      </span>
      {note.text}
      {note.retry.length > 0 && (
        <button type="button" onClick={handleRetry} className={NOTE_ACTION}>
          Try again
        </button>
      )}
    </div>
  );
}
