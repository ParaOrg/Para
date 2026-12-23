import type { ReactNode } from 'react';

import { EndIcon, StartIcon, SwitchVerticalIcon } from '@/shared/ui/route-icons';

interface FromToBoxProps {
  /** Where the ride starts, as S: "Your location", or the place once swapped. */
  start: string;
  /** Where it goes, as E. */
  end: string;
  onSwap: () => void;
}

/** One end: its disc, its word and its name, a name too long cut with "…". */
function End({ icon, word, name }: { icon: ReactNode; word: string; name: string }) {
  return (
    <div className="flex items-center gap-2.5 p-3">
      <dt className="flex shrink-0 items-center gap-2.5 text-sm/5 text-text-secondary">
        <span aria-hidden className="size-5 shrink-0 text-text-primary *:size-full">
          {icon}
        </span>
        <span className="w-9">{word}</span>
      </dt>
      <dd className="min-w-0 flex-1 truncate text-base-lower text-text-primary">{name}</dd>
    </div>
  );
}

/** Go here's two ends in one box, and ⇅ that swaps them (Figma FromToBox, 5386:2721). */
export function FromToBox({ start, end, onSwap }: FromToBoxProps) {
  return (
    <div className="flex items-center gap-2 px-4 pb-2">
      <dl className="min-w-0 flex-1 divide-y divide-stroke-secondary overflow-clip rounded-xl bg-bg-fill-secondary">
        <End icon={<StartIcon />} word="From" name={start} />
        <End icon={<EndIcon />} word="To" name={end} />
      </dl>
      <button
        type="button"
        aria-label="Swap start and destination"
        title="Swap start and destination"
        onClick={onSwap}
        className="size-8 shrink-0 rounded-full bg-surface-secondary p-1.5 text-text-primary outline-none *:size-full focus-visible:ring-2 focus-visible:ring-brand-surface"
      >
        <SwitchVerticalIcon />
      </button>
    </div>
  );
}
