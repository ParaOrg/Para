import { memo, use, useEffect, useRef, type ReactNode } from 'react';

import { DrawingOriginContext } from './drawing-origin';
import { IkotNameField } from './ikot-name-field';
import { LoopToggle } from './loop-toggle';
import { ModeField } from './mode-field';
import type { RefusedField } from './save-checks';
import type { useSavePanel } from './use-save-panel';
import { ViaField } from './via-field';

// The fields that read none of the line: each point added or undone re-renders the panel, and
// they keep their render unless their own value changes.
const MemoizedViaField = memo(ViaField);
const MemoizedModeField = memo(ModeField);
const MemoizedLoopToggle = memo(LoopToggle);

interface RouteFieldsProps {
  panel: ReturnType<typeof useSavePanel>;
  /** A saved line's mode stays as it is, beside what locks the other facts. */
  isModeLocked: boolean;
  /** A saved route's: a change here is a change to both its directions. */
  isEdit: boolean;
  /** The route's two ends, which an ikot has none of. */
  ends: ReactNode;
}

/**
 * The route's own facts (the studio's Figma, E1): its ends, its via and its vehicle, and whether it
 * is an ikot, which is asked first once it is one, over its name.
 */
export function RouteFields({ panel, isModeLocked, isEdit, ends }: RouteFieldsProps) {
  const { isLoop, routeLocked, refusal, parent, mode } = panel;
  const origin = use(DrawingOriginContext);
  const toggleRef = useRef<HTMLDivElement>(null);
  const wasLoop = useRef(isLoop);
  // Ticked or unticked, the box moves to the other end of the fields, and its focus with it.
  useEffect(() => {
    if (wasLoop.current === isLoop) return;
    wasLoop.current = isLoop;
    toggleRef.current?.querySelector('input')?.focus();
  }, [isLoop]);
  const errorAt = (field: RefusedField) =>
    refusal?.fields.at(-1) === field ? refusal.text : undefined;
  const toggle = (
    <div ref={toggleRef} key="toggle">
      <MemoizedLoopToggle
        isLoop={isLoop}
        isLocked={panel.loopLocked}
        isShort
        onChange={panel.setIsLoop}
      />
    </div>
  );
  return (
    <section aria-label="Route facts" className="flex shrink-0 flex-col gap-3 lg:gap-4">
      {isLoop ? (
        <>
          {toggle}
          <IkotNameField
            value={panel.signboard}
            isLocked={routeLocked}
            error={errorAt('ikot-name')}
            onChange={panel.setSignboard}
          />
        </>
      ) : (
        ends
      )}
      <MemoizedViaField
        value={panel.via}
        isLoop={isLoop}
        isLocked={routeLocked}
        error={errorAt('via')}
        onChange={panel.setVia}
      />
      <MemoizedModeField
        mode={mode}
        isLocked={isModeLocked}
        onChange={panel.setMode}
        hint={parent ? undefined : origin?.hintOf(mode)}
      />
      {!isLoop && toggle}
      {isEdit && !isLoop && (
        <p className="text-sm/5 text-para-text-secondary">
          These are the route’s: a change here changes both its directions.
        </p>
      )}
      {origin?.section}
    </section>
  );
}
