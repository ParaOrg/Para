import { useId, useRef } from 'react';

import { Button } from '@/design-system/primitives/button';
import type { Hotspot } from '@/features/routes/model/hotspots';

import { ShownSignboardList } from './shown-signboard-list';
import { SignboardHeading } from './signboard-heading';
import { placesLine } from './signboard-places';
import { SignboardSwitchRow } from './signboard-switch-row';
import type { DirectionBoards } from './use-direction-signboards';
import { useSwitchFocus } from './use-switch-focus';
import type { Signboard } from '../data/signboard-library-read';
import { AddIcon } from '../panels/new-menu-icons';

interface SignboardSwitchesProps {
  boards: Omit<DirectionBoards, 'status' | 'passed' | 'lockedReason'>;
  hotspots: readonly Hotspot[];
  /** Whom the boards on are shown to: "Shown to commuters going northbound". */
  shownTo: string;
  onOpenLibrary: () => void;
  onAdd: () => void;
  /** The signboard pointed at, by mouse or by focus; null for none. */
  onPoint: (signboard: Signboard | null) => void;
}

/**
 * The route card's Signboard (Figma 5485:10213, 5488:12073): the boards on for the way on show, in
 * the order commuters see them; then those of the places it passes, off. With neither, a box
 * saying so.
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
  const { shown, offered, problem, switchOn, switchOff, moveBy } = boards;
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
      className="flex w-full flex-col gap-1 font-sn-pro outline-none"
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
        />
      )}
      {offered.length > 0 && (
        <>
          <p className="pt-3 text-xs/4 text-text-tertiary">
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
      {shown.length + offered.length > 0 ? (
        <div className="pt-2">{addButton}</div>
      ) : (
        <div className="flex w-full flex-col items-center gap-1.5 rounded-xl bg-bg-surface-secondary px-4 py-5 text-center">
          <p className="text-sm/5 font-semibold text-text-primary">
            No signboard from the places it passes
          </p>
          <p className="text-xs/4 text-text-tertiary">Add one, or pick any from all signboards.</p>
          <div className="pt-1.5">{addButton}</div>
        </div>
      )}
      {problem && (
        <p role="alert" className="text-sm/5 text-content-error">
          {problem}
        </p>
      )}
    </section>
  );
}
