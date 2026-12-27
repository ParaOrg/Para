import { areFactsAsStored, isLineAsStored } from './is-as-stored';
import type { useSavePanel, UseSavePanelOptions } from './use-save-panel';
import { useStoredDrawing } from '../data/use-stored-drawing';

/**
 * Whether the form holds something that is not in the stored draft, or in the approved route:
 * leaving would lose it, and Approve would leave it out. Until what is stored is read, it does.
 */
export function useRouteChanged(
  draw: UseSavePanelOptions['draw'],
  existing: UseSavePanelOptions['existing'],
  panel: ReturnType<typeof useSavePanel>,
): boolean {
  const { headId, tailId } = panel.ends;
  const storedDrawing = useStoredDrawing(existing);
  return (
    !storedDrawing ||
    !isLineAsStored(draw, storedDrawing) ||
    !areFactsAsStored({ ...panel, headId, tailId }, panel.parent, panel.newRouteMode)
  );
}
