import { useLayoutEffect, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';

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
    return () => {
      if (notice?.contains(document.activeElement))
        notice.parentElement?.querySelector('h2')?.focus();
    };
  }, []);
  return (
    <div
      ref={noticeRef}
      className="flex shrink-0 items-center justify-between gap-3 border-b border-border-primary px-4 py-2"
    >
      <p role="status" className="text-xs/4 text-text-secondary">
        {isReading ? 'Reading again…' : words}
      </p>
      <div className="shrink-0">
        <Button
          variant="secondary"
          size="small"
          label="Try again"
          // Not disabled, which would drop the focus from it.
          aria-disabled={isReading}
          onClick={() => {
            if (!isReading) onRetry();
          }}
        />
      </div>
    </div>
  );
}
