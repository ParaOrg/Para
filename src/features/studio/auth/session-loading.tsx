import { BusySpinner } from '../common/busy-spinner';

/** While a saved session is looked up (Figma 63:132): neither the door nor the workshop yet. */
export function SessionLoading() {
  return (
    <div className="grid h-full place-items-center bg-para-surface-page p-4">
      <p
        role="status"
        className="flex w-full max-w-86 items-center gap-2 rounded-2xl bg-para-surface-default p-3 font-sn-pro text-sm/5 text-para-text-secondary shadow-large"
      >
        <span aria-hidden className="size-4.5 shrink-0 *:size-full">
          <BusySpinner />
        </span>
        Loading…
      </p>
    </div>
  );
}
