import { useState } from 'react';

import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import type { DeleteStanding } from './delete-standing';
import type { SaveToast } from './save-toast';
import { useConfirm } from './use-confirm';
import { useDeleteDirection } from './use-delete-direction';
import { useTakeDown } from './use-take-down';

interface DeleteActionsOptions {
  signedIn: boolean;
  /** Signed out, a delete asks for sign-in instead. */
  onSignInNeeded: () => void;
  saved: Pick<ReturnType<typeof useSavedRoutes<DirectionRow>>, 'directions' | 'select' | 'reload'>;
  hotspots: Pick<ReturnType<typeof useSavedHotspots<HotspotRow>>, 'select' | 'reload'>;
  setNotice: (toast: SaveToast | null) => void;
}

/**
 * Delete on a route's panel and Take down on a hotspot's. Each confirms first, then writes, closes
 * the panel and reloads. While its panel is open, what is under way, what stopped it and what
 * refuses it are said there (`standing`), with Try again; after that, in the studio's messages.
 * Another editor's draft refuses either.
 */
export function useDeleteActions({
  signedIn,
  onSignInNeeded,
  saved,
  hotspots,
  setNotice,
}: DeleteActionsOptions) {
  const { confirm, confirmDialog } = useConfirm();
  const [standing, setStanding] = useState<DeleteStanding | null>(null);
  const said = { confirm, setStanding, setNotice };
  const deleteDirection = useDeleteDirection({ saved, ...said });
  const takeDownHotspot = useTakeDown({ directions: saved.directions, hotspots, ...said });

  // As Done does: signed out, the write would go out on the publishable key and be refused. Asking
  // for sign-in first lets it go through.
  const whenSignedIn =
    <TSubject>(run: (subject: TSubject) => Promise<void>) =>
    async (subject: TSubject) => {
      if (signedIn) await run(subject);
      else onSignInNeeded();
    };
  return {
    onDelete: whenSignedIn(deleteDirection),
    onDeleteHotspot: whenSignedIn(takeDownHotspot),
    standing,
    confirmDialog,
  };
}
