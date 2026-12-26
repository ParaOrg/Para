import { useId, useState } from 'react';

import { EyeOpenIcon } from '@/design-system/primitives/field-icons';
import { Switch } from '@/design-system/primitives/switch';

import { MAP_CHOICES, type MapChoicesProps } from './map-choices';
import { MapChoicesStatus } from './map-choices-status';
import { CardTitle } from '../common/card-title';
import { StudioDialog } from '../common/studio-dialog';

/** On the map, on a phone (the studio's Figma, J11): a button over the map, opening a sheet of switches. */
export function MapChoicesSheet({ shown, onChange, ...status }: MapChoicesProps) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        className="absolute top-[calc(0.75rem+var(--message-room,0px))] left-3 z-10 flex h-10 items-center gap-1.5 rounded-xl bg-para-surface-raised px-3 font-sn-pro text-sm/5 font-semibold text-para-text-primary shadow-large hover:bg-para-surface-hover"
      >
        <span aria-hidden className="size-4.5 *:size-full">
          <EyeOpenIcon />
        </span>
        On the map
      </button>
      {isOpen && (
        <StudioDialog labelledBy={`${id}-title`} onDismiss={close}>
          <div className="flex flex-col gap-1">
            <CardTitle id={`${id}-title`} title="On the map" onClose={close} />
            <ul className="flex flex-col gap-1 pt-2">
              {MAP_CHOICES.map(({ id: choice, label, Icon }) => (
                <li key={choice} className="flex h-10 items-center gap-3">
                  <span aria-hidden className="size-5 text-para-icon-primary *:size-full">
                    <Icon />
                  </span>
                  <span id={`${id}-${choice}`} className="flex-1 text-base/6 font-medium">
                    {label}
                  </span>
                  <Switch
                    state={shown[choice] ? 'on' : 'rest'}
                    labelledBy={`${id}-${choice}`}
                    onClick={() => onChange(choice, !shown[choice])}
                  />
                </li>
              ))}
            </ul>
            <MapChoicesStatus {...status} />
          </div>
        </StudioDialog>
      )}
    </>
  );
}
