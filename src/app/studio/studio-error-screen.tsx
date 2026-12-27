import { Button } from '@/design-system/primitives/button';
import { AlertCircleIcon } from '@/design-system/primitives/field-icons';
import { useFocusHeading } from '@/shared/hooks/use-focus-heading';

/**
 * The studio in its place when a screen of it fails (Figma 66:5367): its code could not be
 * fetched, or a bug. Try again loads the page afresh; a drawing kept on this device comes back.
 */
export function StudioErrorScreen() {
  const headingRef = useFocusHeading();
  return (
    <main className="grid min-h-dvh place-items-center bg-para-surface-page px-6 font-sn-pro">
      <div className="flex w-full max-w-85.5 flex-col items-center gap-4 rounded-xl bg-para-surface-raised px-6 py-8 text-center shadow-large">
        <span
          aria-hidden
          className="grid size-12 place-items-center rounded-xl bg-para-status-danger text-para-text-danger"
        >
          <span className="size-6 *:size-full">
            <AlertCircleIcon />
          </span>
        </span>
        <div className="flex flex-col gap-1">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-base/6 font-bold text-para-text-primary outline-none"
          >
            Something went wrong
          </h1>
          <p className="text-sm/5 text-para-text-secondary">Check your signal, then try again.</p>
        </div>
        <Button variant="secondary" label="Try again" onClick={() => window.location.reload()} />
      </div>
    </main>
  );
}
