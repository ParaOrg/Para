import { CUT_WORDS } from './along-the-way';
import { CutIcon } from './recording-icons';

/** Over a recording exactly as long as Para takes (5457:8661): there may be more of it on the phone. */
export function CutNotice() {
  return (
    <div className="flex gap-2.5 rounded-xl bg-para-status-warning p-3">
      <span className="size-5 shrink-0 text-para-text-warning *:size-full">
        <CutIcon />
      </span>
      <div className="flex flex-col gap-0.5">
        <p className="text-sm/5 font-bold text-text-primary">{CUT_WORDS}</p>
        <p className="text-sm/5 text-text-secondary">
          Para takes the first 6 hours of a recording. If there is more, it stayed on the phone, so
          the last ride may not reach its terminal.
        </p>
      </div>
    </div>
  );
}
