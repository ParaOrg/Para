import type { SwitchRefusal } from './use-signboard-library';
import { PanelNote } from '../common/panel-note';

interface RefusedSwitchProps {
  refusal: SwitchRefusal | null;
  /** The way on show: another's refusal is not said on its card. */
  directionId: string;
}

/** Why a board was not switched on or off, on a panel that has no switches to say it by. */
export function RefusedSwitch({ refusal, directionId }: RefusedSwitchProps) {
  if (refusal?.directionId !== directionId) return null;
  return <PanelNote tone="problem">{refusal.text}</PanelNote>;
}
