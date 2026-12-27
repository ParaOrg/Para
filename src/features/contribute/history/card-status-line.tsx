import type { ComponentType } from 'react';

import { cn } from '@/shared/utils/cn';

import type { CardStatus, CardStatusTone } from './card-status';
import { CheckIcon, RetryIcon, SendingIcon, WaitingIcon } from '../common/history-icons';

/** The card's own line, or the ride sheet's larger one (Figma 4569:4974). */
type CardStatusLineSize = 'card' | 'sheet';

interface CardStatusLineProps {
  status: CardStatus;
  size?: CardStatusLineSize;
  /** The card's recording in words, so the retry button says which one it sends. */
  fullName: string;
  onRetry: () => void;
}

const TONE_CLASSES: Record<CardStatusTone, string> = {
  uploaded: 'text-content-success',
  retry: 'text-content-warning',
  sending: 'text-content-tertiary',
  waiting: 'text-content-tertiary',
  quiet: 'text-content-tertiary',
  problem: 'text-content-error',
};

const LINE_CLASSES: Record<CardStatusLineSize, string> = {
  card: 'gap-1.5 text-xs/4 font-semibold',
  sheet: 'gap-1.5 text-sm/5',
};

const TONE_ICONS: Partial<Record<CardStatusTone, ComponentType>> = {
  uploaded: CheckIcon,
  sending: SendingIcon,
  waiting: WaitingIcon,
  retry: RetryIcon,
};

/**
 * A card's upload status (Figma's Recording card, 5445:3691): an icon where Figma draws one and the words, so the
 * state never rests on colour alone. A failure's whole line is the retry button. The words are
 * announced as they change.
 */
export function CardStatusLine({ status, size = 'card', fullName, onRetry }: CardStatusLineProps) {
  const Icon = TONE_ICONS[status.tone];
  const content = (
    <>
      {Icon && (
        <span aria-hidden className="size-4 shrink-0 *:size-full">
          <Icon />
        </span>
      )}
      <span className="min-w-0 flex-1 text-left">{status.words}</span>
    </>
  );
  const line = cn('flex min-w-0 flex-1 items-center', LINE_CLASSES[size]);
  return (
    <div aria-live="polite" className="flex min-w-0 flex-1">
      {status.tone === 'retry' ? (
        <button
          type="button"
          aria-label={`${status.words}, ${fullName}`}
          onClick={onRetry}
          className={cn(line, TONE_CLASSES[status.tone])}
        >
          {content}
        </button>
      ) : (
        <p className={cn(line, TONE_CLASSES[status.tone])}>{content}</p>
      )}
    </div>
  );
}
