import type { ReactNode } from 'react';

import { ChevronLeftIcon } from '@/shared/ui/route-icons';
import { cn } from '@/shared/utils/cn';

import type { PublicationSubject } from '../data/publication';
import { ArrowDownIcon, ArrowUpIcon } from '../osm-routes/osm-table-icons';

/** What was done to it. The list cannot tell an approval from a put back. */
const DONE_TEXT = {
  approved: 'Approved or put back',
  taken_down: 'Taken down',
} satisfies Record<PublicationSubject['status'], string>;

interface WaitingRowProps {
  subject: PublicationSubject;
  isChosen: boolean;
  onPress: () => void;
  /** Said under it while it is chosen. */
  children?: ReactNode;
}

/** One route or hotspot tonight's publish brings to the map or takes off it (Figma 73:1447). */
export function WaitingRow({ subject, isChosen, onPress, children }: WaitingRowProps) {
  const isLeaving = subject.status === 'taken_down';
  return (
    <li className="flex flex-col gap-2">
      <button
        type="button"
        aria-pressed={isChosen}
        onClick={onPress}
        className={cn(
          'flex w-full items-center gap-3 rounded-xl p-2 text-left text-sm/5 hover:bg-para-surface-hover',
          isChosen && 'bg-para-surface-hover',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'size-5 shrink-0 *:size-full',
            isLeaving ? 'text-para-icon-danger' : 'text-para-icon-success',
          )}
        >
          {isLeaving ? <ArrowDownIcon /> : <ArrowUpIcon />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold break-words text-para-text-primary">{subject.label}</span>
          <span className="text-para-text-secondary">
            {subject.kind === 'route' ? 'Route' : 'Hotspot'} · {DONE_TEXT[subject.status]}
          </span>
        </span>
        <span
          aria-hidden
          className="size-4 shrink-0 rotate-180 text-para-icon-secondary *:size-full"
        >
          <ChevronLeftIcon />
        </span>
      </button>
      {isChosen && children}
    </li>
  );
}
