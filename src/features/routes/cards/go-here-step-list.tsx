import type { ReactNode } from 'react';

import { EndIcon, HintuanIcon, StartIcon, TerminalIcon } from '@/shared/ui/route-icons';

import type { GoHereStep } from './go-here-steps';
import { WalkIcon } from './walk-icon';

const DISC = {
  start: <StartIcon />,
  hintuan: <HintuanIcon />,
  terminal: <TerminalIcon />,
  end: <EndIcon />,
} satisfies Record<GoHereStep['mark'], ReactNode>;

interface GoHereStepListProps {
  steps: readonly GoHereStep[];
}

/**
 * What to do, in order, on a Go here trip (Figma frame 11, 5392:3705): the discs the map marks the
 * same places with, and the walks in words, which the map's dashed lines only draw.
 */
export function GoHereStepList({ steps }: GoHereStepListProps) {
  return (
    <ol className="flex flex-col gap-3 px-4 py-2">
      {steps.map(({ mark, title, detail, isWalk }) => (
        <li key={mark} className="flex items-start gap-3">
          <span aria-hidden className="size-5 shrink-0 text-text-primary *:size-full">
            {DISC[mark]}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm/5 wrap-break-word">
            <span className="flex items-start gap-1 font-semibold text-text-primary">
              {isWalk && <WalkIcon />}
              <span className="min-w-0">{title}</span>
            </span>
            {detail && <span className="text-text-secondary">{detail}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
