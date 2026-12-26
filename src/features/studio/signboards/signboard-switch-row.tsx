import { useId, type ReactNode } from 'react';

import { Switch } from '@/design-system/primitives/switch';
import { cn } from '@/shared/utils/cn';

import { SignboardPicture } from './signboard-picture';
import { SIGNBOARD_ROW } from './use-switch-focus';

interface SignboardSwitchRowProps {
  /** What its switch is found by once it is switched (useSwitchFocus). */
  id: string;
  src: string;
  name: string;
  /** Under the name: where it is offered, or why it has nowhere. */
  detail: string;
  isOn: boolean;
  /** Another editor holds the route: its switch is seen, not used. */
  isLocked?: boolean;
  onSwitch: () => void;
  /** Pointed at or holding the focus, or no longer: the map shows its board over its hotspot. */
  onPoint: (isPointed: boolean) => void;
  /** What an on row is put in order by; its room is kept on a row with none. */
  handle?: ReactNode;
  /** While a row is dragged: how far this one stands from its place, in px. */
  offset?: number;
  isDragged?: boolean;
}

/** One signboard on the route panel (Figma 69:7): its picture, name, places and switch. */
export function SignboardSwitchRow({
  id,
  src,
  name,
  detail,
  isOn,
  isLocked = false,
  onSwitch,
  onPoint,
  handle,
  offset = 0,
  isDragged = false,
}: SignboardSwitchRowProps) {
  const nameId = useId();
  return (
    <li
      {...{ [SIGNBOARD_ROW]: id }}
      data-testid="signboard-row"
      onPointerEnter={() => onPoint(true)}
      onPointerLeave={() => onPoint(false)}
      onFocus={() => onPoint(true)}
      onBlur={() => onPoint(false)}
      style={offset ? { transform: `translateY(${offset}px)` } : undefined}
      className={cn(
        'flex w-full items-center gap-3 rounded-xl p-2',
        isDragged
          ? 'relative z-10 bg-para-surface-default shadow-large'
          : 'hover:bg-para-surface-hover',
      )}
    >
      <span className="flex w-4 shrink-0 justify-center">{handle}</span>
      <SignboardPicture src={src} />
      <span className="flex min-w-0 flex-1 flex-col text-sm/5 break-words">
        <span id={nameId} className="font-semibold text-para-text-primary">
          {name}
        </span>
        <span className="text-para-text-secondary">{detail}</span>
      </span>
      <Switch
        state={isOn ? 'on' : 'rest'}
        labelledBy={nameId}
        disabled={isLocked}
        onClick={onSwitch}
      />
    </li>
  );
}
