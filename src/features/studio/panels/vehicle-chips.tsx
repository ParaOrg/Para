import {
  isNarrowed,
  NO_PICKS,
  togglePick,
  type Mode,
  type ModePicks,
} from '@/features/routes/model/mode-filter';
import { cn } from '@/shared/utils/cn';

import type { VehicleCount } from './route-list-words';
import { chipClasses } from '../common/chip-look';

/** Each vehicle on its chip, short enough for a phone's row. */
const CHIP_WORD = {
  jeep: 'Jeep',
  ejeep: 'E-Jeep',
  uv: 'UV',
  bus: 'Bus',
  p2p: 'P2P',
  train: 'Train',
  ferry: 'Ferry',
} satisfies Record<Mode, string>;

interface VehicleChipsProps {
  /** How many routes the list holds with nothing picked. */
  total: number;
  vehicles: readonly VehicleCount[];
  picks: ModePicks;
  onPicks: (picks: ModePicks) => void;
}

/**
 * The route list's vehicle filter, always in view (Figma 50:8): All, and a chip for each vehicle
 * in the list with how many ride it. Several can be on at once; All lets them go.
 */
export function VehicleChips({ total, vehicles, picks, onPicks }: VehicleChipsProps) {
  const isAll = !isNarrowed(picks);
  return (
    <div
      role="group"
      aria-label="Vehicles"
      data-testid="vehicle-chips"
      className="flex flex-wrap gap-2"
    >
      <VehicleChip word="All" count={total} isOn={isAll} onPress={() => onPicks(NO_PICKS)} />
      {vehicles.map(({ mode, count }) => (
        <VehicleChip
          key={mode}
          word={CHIP_WORD[mode]}
          count={count}
          isOn={picks.includes(mode)}
          onPress={() => onPicks(togglePick(picks, mode))}
        />
      ))}
    </div>
  );
}

interface VehicleChipProps {
  word: string;
  count: number;
  isOn: boolean;
  onPress: () => void;
}

function VehicleChip({ word, count, isOn, onPress }: VehicleChipProps) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={onPress}
      className={cn('flex h-8 items-center gap-1.5 px-3 @float:h-7', chipClasses(isOn))}
    >
      {word}
      <span className={cn('font-normal', !isOn && 'text-para-text-secondary')}>{count}</span>
    </button>
  );
}
