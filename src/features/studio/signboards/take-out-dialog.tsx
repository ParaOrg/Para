import { useId, type SyntheticEvent } from 'react';

import { Button } from '@/design-system/primitives/button';
import { useModalDialog } from '@/shared/hooks/use-modal-dialog';

import { routeCount } from './signboard-routes';

interface TakeOutDialogProps {
  name: string;
  /** How many routes list it. */
  routes: number;
  /** Why it was not taken out. */
  problem: string | null;
  isSaving: boolean;
  onTakeOut: () => void;
  onKeep: () => void;
}

/** What happens to the routes that show it: nothing. */
function detail(routes: number): string {
  const offered = 'New routes won’t be offered it.';
  if (routes === 0) return offered;
  const [show, keep] = routes === 1 ? ['shows', 'keeps'] : ['show', 'keep'];
  return `${offered} The ${routeCount(routes)} that ${show} it ${keep} it until you switch it off there.`;
}

/** Asked before a signboard leaves the library (Figma 5488:11865). Escape keeps it. */
export function TakeOutDialog({
  name,
  routes,
  problem,
  isSaving,
  onTakeOut,
  onKeep,
}: TakeOutDialogProps) {
  const dialogRef = useModalDialog();
  const titleId = useId();
  const detailId = useId();
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    // Its own cancel, not one for a dialog this one stands in.
    event.stopPropagation();
    onKeep();
  };
  return (
    <dialog
      ref={dialogRef}
      data-testid="take-out-dialog"
      aria-labelledby={titleId}
      aria-describedby={detailId}
      onCancel={handleCancel}
      className="m-auto w-[calc(100%-2rem)] max-w-112 rounded-2xl bg-bg-surface p-6 font-sn-pro shadow-large backdrop:bg-para-surface-scrim/45"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="text-xl/7 font-bold text-text-primary">
            Take “{name}” out of the library?
          </h2>
          <p id={detailId} className="text-base-lower/6 text-text-secondary">
            {detail(routes)}
          </p>
          {problem && (
            <p role="alert" className="pt-2 text-sm/5 text-content-error">
              {problem}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2 *:w-full">
          <Button
            variant="error"
            label="Take it out"
            aria-disabled={isSaving}
            onClick={isSaving ? undefined : onTakeOut}
          />
          <Button variant="secondary" label="Keep it" onClick={onKeep} />
        </div>
      </div>
    </dialog>
  );
}
