import { Button } from '@/design-system/primitives/button';
import type { HotspotKind } from '@/features/routes/model/hotspots';

interface HotspotActionsProps {
  kind: HotspotKind;
  onEdit?: () => void;
  /** Absent for a hotspot that is a draft only: nothing of it is on the map yet. */
  onTakeDown?: () => void;
  /** Another editor has it, or whether one does is still being read: neither can be pressed. */
  isHeld?: boolean;
}

/** What can be done with the open hotspot (Figma 52:1498), side by side. */
export function HotspotActions({ kind, onEdit, onTakeDown, isHeld = false }: HotspotActionsProps) {
  return (
    <div className="flex w-full gap-2 *:flex-1">
      <Button variant="primary" label={`Edit ${kind}`} disabled={isHeld} onClick={onEdit} />
      {onTakeDown && (
        <Button variant="secondary" label="Take down" disabled={isHeld} onClick={onTakeDown} />
      )}
    </div>
  );
}
