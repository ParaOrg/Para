import type { SwitchRefusal } from './use-signboard-library';

interface RefusedSwitchProps {
  refusal: SwitchRefusal | null;
  /** The way on show: another's refusal is not said on its card. */
  directionId: string;
  className?: string;
}

/** Why a board was not switched on or off, on a card that has no switches to say it by. */
export function RefusedSwitch({ refusal, directionId, className }: RefusedSwitchProps) {
  if (refusal?.directionId !== directionId) return null;
  return (
    <div className={className}>
      <p role="alert" className="font-sn-pro text-sm/5 text-content-error">
        {refusal.text}
      </p>
    </div>
  );
}
