import type { Ref } from 'react';

import { Button } from '@/design-system/primitives/button';

import { NavigationOffIcon } from '../search/navigation-off-icon';
import { FINDING_YOU, type StartLocation } from '../search/start-location';

interface StartFromAskProps extends Pick<StartLocation, 'isFinding' | 'onTurnOn'> {
  /** Its heading, which takes the focus. */
  headingRef?: Ref<HTMLHeadingElement>;
  /** "Pick a start instead". */
  onPickStart: () => void;
}

/**
 * Para's own question before the browser's, as Go here opens with location off (Figma frame 9a,
 * 5391:3566): start from where the commuter is, or from a place they pick. While they are being
 * found its button says so and does nothing, keeping its focus; a start can still be picked.
 */
export function StartFromAsk({ headingRef, isFinding, onTurnOn, onPickStart }: StartFromAskProps) {
  return (
    <>
      <div className="flex flex-col gap-2 px-4 py-3">
        <span aria-hidden className="size-7 text-text-primary *:size-full">
          <NavigationOffIcon />
        </span>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-lg/6.5 font-bold text-text-primary outline-none"
        >
          Start from where you are?
        </h2>
        <p className="text-sm/5 text-text-secondary">
          Turn on location to plan from here. Para uses it on this phone only, to find rides near
          you.
        </p>
      </div>
      <div className="flex flex-col gap-2 px-4 pt-2 pb-6">
        <Button
          variant="primary"
          label={isFinding ? FINDING_YOU : 'Turn on location'}
          aria-disabled={isFinding || undefined}
          onClick={isFinding ? undefined : onTurnOn}
        />
        <Button variant="plain" label="Pick a start instead" onClick={onPickStart} />
      </div>
    </>
  );
}
