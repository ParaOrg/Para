import type { useSavedHotspots } from '@/features/routes/map/use-saved-hotspots';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import type { DeleteStanding } from './delete-standing';
import { heldText, reasonOf, takeDownQuestion } from './delete-words';
import { endsRefusal } from './hotspot-in-use';
import type { SaveToast } from './save-toast';
import type { useConfirm } from './use-confirm';
import { otherEditorHolding } from '../data/draft-guard';
import { draftRefusal } from '../data/draft-save';
import { draftOf, takeDown } from '../data/drafts';

interface UseTakeDownOptions {
  directions: readonly DirectionRow[];
  hotspots: Pick<ReturnType<typeof useSavedHotspots<HotspotRow>>, 'select' | 'reload'>;
  confirm: ReturnType<typeof useConfirm>['confirm'];
  setStanding: (standing: DeleteStanding | null) => void;
  setNotice: (toast: SaveToast | null) => void;
}

/** A hotspot off the map, by take-down, which Put back undoes (useDeleteActions). */
export function useTakeDown({
  directions,
  hotspots,
  confirm,
  setStanding,
  setNotice,
}: UseTakeDownOptions) {
  const run = async (hotspot: HotspotRow, isAgreed: boolean): Promise<void> => {
    const { id: subjectId, kind } = hotspot;
    setStanding(null);
    // A route's end cannot go while the route names it (endsRefusal).
    const refusal = endsRefusal(hotspot, directions);
    if (refusal) {
      setStanding({ subjectId, state: 'stopped', text: refusal });
      return;
    }
    if (!isAgreed && !(await confirm(takeDownQuestion(hotspot)))) return;
    let isGone = false;
    try {
      setStanding({ subjectId, state: 'busy', text: `Taking down this ${kind}…` });
      const holder = await otherEditorHolding(await draftOf('hotspot', hotspot.id));
      if (holder !== null) {
        setStanding({ subjectId, state: 'blocked', text: heldText(holder, kind, 'taken down') });
        return;
      }
      const refused = draftRefusal(await takeDown('hotspot', hotspot.id));
      if (refused) throw new Error(refused);
      isGone = true;
      setStanding(null);
      hotspots.select(null);
      await hotspots.reload();
    } catch (e) {
      const reason = reasonOf(e);
      if (isGone) {
        // Its panel has closed: said over the map.
        setNotice({
          kind: 'problem',
          text: `Taken down, but the map was not read again: ${reason}.`,
        });
        return;
      }
      setStanding({
        subjectId,
        state: 'stopped',
        text: `It was not taken down: ${reason}. This ${kind} is still on the map.`,
        onRetry: () => void run(hotspot, true),
      });
    }
  };
  return (hotspot: HotspotRow) => run(hotspot, false);
}
