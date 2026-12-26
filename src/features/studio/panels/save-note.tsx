import { useEffect, useRef, type ComponentProps } from 'react';

import type { SaveFailure, WayOn } from './save-failure';
import { say } from '../common/messages';
import { PanelNote } from '../common/panel-note';
import { notifyPublishUnanswered } from '../data/review-events';

interface SaveNoteProps {
  failure: SaveFailure;
  /** A draft is stored for what is on screen, so the saves' Publish reads Approve (SaveFooter). */
  hasDraft: boolean;
  /** Presses the same save again. */
  onTryAgain: () => void;
  /** The saves themselves can't be pressed now, and so neither can Try again. */
  isRetryOff?: boolean;
}

function checkMap(): void {
  notifyPublishUnanswered();
  say('check-map', {
    tone: 'note',
    text: 'Reading the map again. If it was published, it is on the map now.',
  });
}

/**
 * Why a form's save was refused or failed, and what to press about it (the studio's Figma, E7 and
 * E8). The fields can run long, so it is scrolled into view as it appears or changes, the nearest
 * way and with the focus left where it is: the alert role reads it out. One that says to press
 * Publish again names the button as it is there now.
 */
export function SaveNote({ failure, hasDraft, onTryAgain, isRetryOff = false }: SaveNoteProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { text, tone, wayOn } = failure;
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, [text]);
  const actions = {
    'try-again': { label: 'Try again', onPress: onTryAgain, isDisabled: isRetryOff },
    // The map's own rows are read again, as they were when the publish had no answer.
    'check-map': { label: 'Check the map', onPress: checkMap },
  } satisfies Record<WayOn, ComponentProps<typeof PanelNote>['action']>;
  return (
    <div ref={ref} className="shrink-0">
      <PanelNote tone={tone} role="alert" action={wayOn ? actions[wayOn] : undefined}>
        {hasDraft ? text.replace('ress Publish again', 'ress Approve again') : text}
      </PanelNote>
    </div>
  );
}
