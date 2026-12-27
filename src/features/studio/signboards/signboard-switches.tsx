import { useId, useRef, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { Hotspot } from '@/features/routes/model/hotspots';

import { ShownSignboardList } from './shown-signboard-list';
import { SignboardHeading } from './signboard-heading';
import { placesLine } from './signboard-places';
import { SignboardSwitchRow } from './signboard-switch-row';
import type { DirectionBoards } from './use-direction-signboards';
import { useSwitchFocus } from './use-switch-focus';
import { PanelNote } from '../common/panel-note';
import type { Signboard } from '../data/signboard-library-read';
import { AddIcon } from '../panels/new-menu-icons';

interface SignboardSwitchesProps {
  boards: Omit<DirectionBoards, 'status' | 'passed' | 'fitting'>;
  hotspots: readonly Hotspot[];
  /** Whom the boards on are shown to: "Shown to commuters going northbound". */
  shownTo: string;
  onOpenLibrary: () => void;
  onAdd: () => void;
  /** The signboard pointed at, by mouse or by focus; null for none. */
  onPoint: (signboard: Signboard | null) => void;
}

/**
 * The route panel's Signboards (Figma 69:7, 69:667): the boards on for the way on show, in the
 * order commuters see them; then those of the places it passes, off. With neither, a box saying
 * so. While another editor holds the route, the boards on are there to read, and why.
 */
export function SignboardSwitches({
  boards,
  hotspots,
  shownTo,
  onOpenLibrary,
  onAdd,
  onPoint,
}: SignboardSwitchesProps) {
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const follow = useSwitchFocus(sectionRef);
  const { shown, problem, lockedReason, switchOn, switchOff, moveBy } = boards;
  const isLocked = lockedReason !== null;
  const offered = isLocked ? [] : boards.offered;
  const placesOf = (signboard: Signboard) => placesLine(signboard.hotspotIds, hotspots);
  const addButton = (
    <Button
      variant="secondary"
      size="small"
      label="Add a signboard"
      firstIcon={<AddIcon />}
      onClick={onAdd}
    />
  );

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      data-testid="route-signboards"
      aria-labelledby={headingId}
      className="flex w-full flex-col gap-2 font-sn-pro outline-none"
    >
      <SignboardHeading id={headingId} onOpenLibrary={onOpenLibrary} />
      {shown.length > 0 && (
        <ShownSignboardList
          label={shownTo}
          rows={shown}
          placesOf={placesOf}
          onSwitchOff={(row) => {
            follow(row.signboard?.id ?? row.key);
            onPoint(null);
            switchOff(row);
          }}
          onMove={moveBy}
          onPoint={onPoint}
          isLocked={isLocked}
        />
      )}
      {offered.length > 0 && (
        <>
          <p className="text-sm/5 text-para-text-secondary">
            {shown.length > 0 ? 'Also from' : 'From'} places it passes · {offered.length}
          </p>
          <ul aria-label="From places it passes" className="flex w-full flex-col gap-1">
            {offered.map((signboard) => (
              <SignboardSwitchRow
                key={signboard.id}
                id={signboard.id}
                src={signboard.src}
                name={signboard.name}
                detail={placesOf(signboard)}
                isOn={false}
                onSwitch={() => {
                  follow(signboard.id);
                  onPoint(null);
                  switchOn(signboard);
                }}
                onPoint={(isPointed) => onPoint(isPointed ? signboard : null)}
              />
            ))}
          </ul>
        </>
      )}
      <SignboardsFoot isLocked={isLocked} hasBoards={shown.length + offered.length > 0}>
        {addButton}
      </SignboardsFoot>
      {lockedReason && <PanelNote tone="locked">{lockedReason}</PanelNote>}
      {problem && <PanelNote tone="problem">{problem}</PanelNote>}
    </section>
  );
}

interface SignboardsFootProps {
  isLocked: boolean;
  /** The way has a board, on or offered. */
  hasBoards: boolean;
  /** Add a signboard. */
  children: ReactNode;
}

/** Under the boards: Add a signboard; with none, in a box that says so. */
function SignboardsFoot({ isLocked, hasBoards, children }: SignboardsFootProps) {
  if (isLocked)
    return hasBoards ? null : (
      <p className="text-sm/5 text-para-text-secondary">No signboards yet.</p>
    );
  if (hasBoards) return <div className="self-start">{children}</div>;
  return (
    <div className="flex w-full flex-col items-center gap-2 rounded-xl bg-para-surface-sunken px-4 py-5 text-center text-sm/5">
      <p className="font-semibold text-para-text-primary">No signboard from the places it passes</p>
      <p className="text-para-text-secondary">Add one, or pick any from all signboards.</p>
      {children}
    </div>
  );
}
