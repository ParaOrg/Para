import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';

import { LibraryTitle } from './library-title';

interface LibraryNoticeProps {
  onBack: () => void;
  /** Given once the library could not be read. */
  onRetry?: () => void;
}

/** The library while it is read, or when it can't be. */
export function LibraryNotice({ onBack, onRetry }: LibraryNoticeProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4 p-4">
      <LibraryTitle id={titleId} title="Signboards" onBack={onBack} />
      {onRetry ? (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="text-sm/5 text-content-error">
            Couldn&apos;t read the signboards.
          </p>
          <Button variant="secondary" size="small" label="Try again" onClick={onRetry} />
        </div>
      ) : (
        <p role="status" className="text-sm/5 text-text-tertiary">
          Loading signboards…
        </p>
      )}
    </section>
  );
}
