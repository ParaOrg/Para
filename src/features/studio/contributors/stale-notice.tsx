import { useLayoutEffect, useRef } from 'react';

import { PanelNote } from '../common/panel-note';

interface StaleNoticeProps {
  /** What failed, and what this stands over instead. */
  words: string;
  isReading: boolean;
  onRetry: () => void;
}

/** Over what was read before, where reading it again failed: it stays, and may be asked for again. */
export function StaleNotice({ words, isReading, onRetry }: StaleNoticeProps) {
  const noticeRef = useRef<HTMLDivElement>(null);
  // Read again, it goes with its button: the focus moves to the heading of what it stood over.
  useLayoutEffect(() => {
    const notice = noticeRef.current;
    const panel = notice?.closest('[role="region"]');
    return () => {
      if (notice?.contains(document.activeElement)) panel?.querySelector('h2')?.focus();
    };
  }, []);
  return (
    <div ref={noticeRef} className="shrink-0">
      <PanelNote
        tone={isReading ? 'busy' : 'offline'}
        footer={
          <button
            type="button"
            // Not disabled, which would drop the focus from it.
            aria-disabled={isReading}
            onClick={() => {
              if (!isReading) onRetry();
            }}
            className="rounded-sm font-semibold text-para-text-action hover:underline aria-disabled:text-para-text-disabled aria-disabled:no-underline"
          >
            Try again
          </button>
        }
      >
        {isReading ? 'Reading again…' : words}
      </PanelNote>
    </div>
  );
}
