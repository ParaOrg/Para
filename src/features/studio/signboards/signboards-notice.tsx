import { useId, type ReactNode } from 'react';

import { SignboardHeading } from './signboard-heading';
import { SignboardPicture } from './signboard-picture';
import { BusySpinner } from '../common/busy-spinner';
import { PanelNote } from '../common/panel-note';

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
      className="flex w-full flex-col gap-2 font-sn-pro"
    >
      <SignboardHeading id={headingId} />
      {listed.length > 0 && (
        <div aria-hidden className="flex flex-wrap gap-2">
          {listed.map((src) => (
            <SignboardPicture key={src} src={src} />
          ))}
        </div>
      )}
      {onRetry ? (
        <PanelNote tone="problem" action={{ label: 'Try again', onPress: onRetry }}>
          Couldn’t read the signboards. Try again before changing them.
        </PanelNote>
      ) : (
        <p role="status" className="flex items-center gap-2 text-sm/5 text-para-text-secondary">
          <span aria-hidden className="size-4.5 shrink-0 text-para-icon-secondary *:size-full">
            <BusySpinner />
          </span>
          Loading signboards…
        </p>
      )}
      {refused}
    </section>
  );
}
