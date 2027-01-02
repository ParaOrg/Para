import type { ReactNode } from 'react';

import { NavigationOffIcon } from '@/features/routes/search/navigation-off-icon';

import { BusySpinner } from '../common/busy-spinner';
import { CompassSign, NavigationOutlineSign, NavigationSign } from '../common/map-signs';
import { MAP_TOOL_CARD, MapTool } from '../common/map-tool';

/**
 * Where the editor's own place stands: not asked for; asked for and not come yet; the map
 * elsewhere; on them; and on them, turned the way they face.
 */
export type LocateState = 'off' | 'asking' | 'away' | 'following' | 'turned';

const ICON = {
  off: <NavigationOffIcon />,
  asking: <BusySpinner />,
  away: <NavigationOutlineSign />,
  following: <NavigationSign />,
  turned: <CompassSign />,
} satisfies Record<LocateState, ReactNode>;

interface LocateToolProps {
  state: LocateState;
  /** A press can turn the map the way they face: a phone with a compass, read or still to be asked for. */
  canTurn: boolean;
  /** The way they face, degrees from up, while the map stays north up. */
  heading: number | null;
  /** The browser's own word on the place, for the suites. */
  status: string;
  /** No map yet to show a place on. */
  isDisabled?: boolean;
  onPress: () => void;
}

/** What a press does next, which is what the tool is called. */
function labelOf(state: LocateState, canTurn: boolean): string {
  if (state === 'turned') return 'Put north up';
  if (state === 'following' && canTurn) return 'Turn the map the way I face';
  return state === 'off' || state === 'asking' ? 'Turn on my location' : 'Show where I am';
}

/**
 * The map's one button for the editor's own place (Figma B5, 66:6027): turn it on, come back to
 * me, then on a phone turn the map the way I face.
 */
export function LocateTool({
  state,
  canTurn,
  heading,
  status,
  isDisabled,
  onPress,
}: LocateToolProps) {
  const isAsking = state === 'asking';
  return (
    <div className={MAP_TOOL_CARD}>
      <MapTool
        icon={ICON[state]}
        label={labelOf(state, canTurn)}
        hint={isAsking ? 'Finding you…' : undefined}
        isHintHeld={isAsking}
        isOn={state === 'turned' || (state === 'following' && canTurn)}
        turn={state === 'following' ? heading : null}
        disabled={isDisabled}
        onClick={onPress}
        data-testid="where"
        data-state={status}
      />
    </div>
  );
}
