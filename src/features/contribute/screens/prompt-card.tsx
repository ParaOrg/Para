import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';
import { cn } from '@/shared/utils/cn';

import { RecordingIcon } from '../common/recording-icon';

/** What the prompt is about: getting on a vehicle, or the longest a recording may be. */
type PromptKind = 'sakay' | 'limit';

const MARK = {
  sakay: { icon: 'jeep', look: 'bg-surface-success text-content-primary' },
  limit: { icon: 'info', look: 'bg-amber-100 text-amber-800' },
} as const satisfies Record<PromptKind, { icon: string; look: string }>;

interface PromptAnswer {
  label: string;
  onPick: () => void;
}

interface PromptCardProps {
  kind: PromptKind;
  title: string;
  body: string;
  /** The answer that changes nothing. */
  stay: PromptAnswer;
  /** The answer it suggests. */
  go: PromptAnswer;
}

/**
 * A question over the recording card (2a and 2b, 5448:8315): the recording goes on under it,
 * unanswered or not.
 */
export function PromptCard({ kind, title, body, stay, go }: PromptCardProps) {
  const titleId = useId();
  const mark = MARK[kind];
  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="flex flex-col gap-3.5 rounded-3xl bg-surface p-4 font-sn-pro shadow-large motion-safe:animate-fade-in"
    >
      <div className="flex gap-3">
        <span
          aria-hidden
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full',
            mark.look,
          )}
        >
          <RecordingIcon name={mark.icon} className="size-5.5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 id={titleId} className="text-lg/6.5 font-bold text-content-primary">
            {title}
          </h2>
          <p className="text-sm/5 text-content-secondary">{body}</p>
        </div>
      </div>
      <div className="flex gap-2 *:flex-1">
        <Button variant="secondary" label={stay.label} onClick={stay.onPick} />
        <Button variant="primary" label={go.label} onClick={go.onPick} />
      </div>
    </div>
  );
}
