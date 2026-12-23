import type { KeyboardEvent, Ref } from 'react';

import { Button } from '@/design-system/primitives/button';

import { NavigationOffIcon } from '../search/navigation-off-icon';

interface StartFromAskProps {
  /** Its heading, which takes the focus. */
  headingRef?: Ref<HTMLHeadingElement>;
  /** Asks for location, as the locate button does. Called in the tap: a browser may need one. */
  onTurnOn: () => void;
  /** "Pick a start instead", and Escape. */
  onPickStart: () => void;
}

/**
 * Para's own question before the browser's, as Go here opens with location off (Figma frame 9a,
 * 5391:3566): start from where the commuter is, or from a place they pick.
 */
export function StartFromAsk({ headingRef, onTurnOn, onPickStart }: StartFromAskProps) {
  // Taken before the sheet's own Escape, which closes it.
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    onPickStart();
  };
  return (
    <div role="presentation" onKeyDown={handleKeyDown}>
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
        <Button variant="primary" label="Turn on location" onClick={onTurnOn} />
        <Button variant="plain" label="Pick a start instead" onClick={onPickStart} />
      </div>
    </div>
  );
}
