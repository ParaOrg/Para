import { DeleteIcon } from './draw-toolbar-icons';
import { NOTE_ACTION, STRIP_NOTE } from './draw-toolbar-look';
import type { Drawing } from './use-drawing';

/** What the last Delete took: "Point", or "3 points". */
const deletedWhat = ({ area, deletedCount }: Drawing): string => {
  const noun = area ? 'Corner' : 'Point';
  return deletedCount > 1 ? `${deletedCount} ${noun.toLowerCase()}s` : noun;
};

/** For a few seconds after the point card's Delete, in the hint's place: the points back where they were. */
export function PutBack({ draw }: { draw: Drawing }) {
  return (
    <div className={STRIP_NOTE}>
      <span aria-hidden className="size-4.5 shrink-0 *:size-full">
        <DeleteIcon />
      </span>
      {deletedWhat(draw)} deleted
      <button type="button" onClick={draw.putBack} className={NOTE_ACTION}>
        Put back
      </button>
    </div>
  );
}
