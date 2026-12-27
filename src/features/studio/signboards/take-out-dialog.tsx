import { useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';

import { routeCount } from './signboard-routes';
import { BusyButton } from '../common/busy-button';
import { DialogTitle } from '../common/dialog-title';
import { PanelNote } from '../common/panel-note';
import { StudioDialog } from '../common/studio-dialog';
import { useIsPhoneScreen } from '../common/use-is-phone-screen';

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

/** Asked before a signboard leaves the library (Figma 69:1957). Escape keeps it. */
export function TakeOutDialog({
  name,
  routes,
  problem,
  isSaving,
  onTakeOut,
  onKeep,
}: TakeOutDialogProps) {
  const titleId = useId();
  const detailId = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  const isPhone = useIsPhoneScreen();
  return (
    <StudioDialog
      labelledBy={titleId}
      describedBy={detailId}
      onDismiss={onKeep}
      place="question"
      startsAtRef={keepRef}
      testId="take-out-dialog"
    >
      <div className="flex flex-col gap-6">
        <DialogTitle
          id={titleId}
          title={`Take “${name}” out of the library?`}
          detail={detail(routes)}
          detailId={detailId}
        />
        {problem && <PanelNote tone="problem">{problem}</PanelNote>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            ref={keepRef}
            variant={isPhone ? 'secondary' : 'plain'}
            label="Keep it"
            onClick={onKeep}
          />
          <BusyButton
            isBusy={isSaving}
            variant="error"
            label="Take it out"
            aria-disabled={isSaving}
            onClick={isSaving ? undefined : onTakeOut}
          />
        </div>
      </div>
    </StudioDialog>
  );
}
