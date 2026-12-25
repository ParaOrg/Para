import type { Drawing } from './use-drawing';

/** What the last Delete took: "Point", or "3 points". */
const deletedWhat = ({ area, deletedCount }: Drawing): string => {
  const noun = area ? 'Corner' : 'Point';
  return deletedCount > 1 ? `${deletedCount} ${noun.toLowerCase()}s` : noun;
};

/** For a few seconds after the point card's Delete, in the hint's place: the points back where they were. */
export function PutBack({ draw }: { draw: Drawing }) {
  return (
    <div className="pointer-events-auto flex h-10 items-center gap-2.5 rounded-full bg-bg-fill-inverse pr-1.5 pl-4.5 font-sn-pro text-sm/5 font-medium whitespace-nowrap text-text-on-fill">
      {deletedWhat(draw)} deleted
      <button
        type="button"
        onClick={draw.putBack}
        className="rounded-full px-3 py-1 font-semibold underline underline-offset-2 hover:bg-white/10"
      >
        Put back
      </button>
    </div>
  );
}
