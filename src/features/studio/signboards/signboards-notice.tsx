import { useId, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';

import { SignboardHeading } from './signboard-heading';
import { SignboardPicture } from './signboard-picture';

interface SignboardsNoticeProps {
  /** The addresses of the pictures the map's own list has: shown, not to be switched. */
  listed: readonly string[];
  /** Given once a read failed: reads again. Without it, the read is still on its way. */
  onRetry?: () => void;
  /** Why a board was not switched on or off, said here as the switches can't (RefusedSwitch). */
  refused?: ReactNode;
}

/**
 * What stands for the switches while the library and the route's draft are read, or when either
 * can't be: a switch changes the draft's list, so none is offered until that list is known.
 */
export function SignboardsNotice({ listed, onRetry, refused }: SignboardsNoticeProps) {
  const headingId = useId();
  return (
    <section
      data-testid="route-signboards"
      aria-labelledby={headingId}
      aria-busy={!onRetry}
      className="flex w-full flex-col gap-2.5 font-sn-pro"
    >
      <SignboardHeading id={headingId} />
      {listed.length > 0 && (
        <div aria-hidden className="flex flex-wrap gap-3">
          {listed.map((src) => (
            <SignboardPicture key={src} src={src} />
          ))}
        </div>
      )}
      {onRetry ? (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="text-sm/5 text-content-error">
            Couldn&apos;t read the signboards. Try again before changing them.
          </p>
          <Button variant="secondary" size="small" label="Try again" onClick={onRetry} />
        </div>
      ) : (
        <p role="status" className="text-sm/5 text-text-tertiary">
          Loading signboards…
        </p>
      )}
      {refused}
    </section>
  );
}
