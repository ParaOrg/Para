import { IconButton } from '@/design-system/primitives/icon-button';
import { SwitchIcon } from '@/features/routes/cards/switch-icon';

interface RouteListWayProps {
  /** "Going west"; null where no one way fits what is listed. */
  going: string | null;
  /** What ⇄ does, to a screen reader; null where the list has no other way round. */
  wayTo: string | null;
  isSwitchable: boolean;
  isBack: boolean;
  onFlip: () => void;
}

/** Which way the listed routes go, and ⇄ to list them the other way round (Figma 50:8). */
export function RouteListWay({ going, wayTo, isSwitchable, isBack, onFlip }: RouteListWayProps) {
  if (!going && !wayTo) return null;
  return (
    <div className="flex min-h-10 items-center justify-between gap-2">
      <p className="text-sm/5 text-para-text-secondary">{going}</p>
      {wayTo && (
        <IconButton
          variant="special"
          label={wayTo}
          tooltip="top"
          icon={<SwitchIcon />}
          disabled={!isSwitchable}
          data-testid="chooser-flip"
          data-back={isBack}
          onClick={onFlip}
        />
      )}
    </div>
  );
}
