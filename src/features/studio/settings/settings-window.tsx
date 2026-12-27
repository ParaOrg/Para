import type { MapLibreMap } from 'maplibre-gl';
import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { IconButton } from '@/design-system/primitives/icon-button';
import { ChevronLeftIcon } from '@/shared/ui/route-icons';

import { AccountSettings } from './account-settings';
import { DrawingSettings } from './drawing-settings';
import { HelpSettings } from './help-settings';
import { KeyboardShortcuts } from './keyboard-shortcuts';
import { MapSettings } from './map-settings';
import { SettingsNote } from './settings-note';
import { SignOutEverywhere } from './sign-out-everywhere';
import { useSavedNote } from './use-saved-note';
import { DialogTitle } from '../common/dialog-title';
import { StudioDialog } from '../common/studio-dialog';

interface SettingsWindowProps {
  /** The signed-in account's. */
  email: string;
  map: MapLibreMap | null;
  onChangePassword: () => void;
  onOpenSources: () => void;
  signOutEverywhere: () => Promise<boolean>;
  onClose: () => void;
}

/**
 * Settings (Figma 82:1193): the account, how the map looks, what a new route begins with, and
 * help. The map's and the drawing's choices take effect and are kept on this device as they are
 * made: there is no Save.
 */
export function SettingsWindow({
  email,
  map,
  onChangePassword,
  onOpenSources,
  signOutEverywhere,
  onClose,
}: SettingsWindowProps) {
  const headingId = useId();
  const [areShortcutsOpen, setAreShortcutsOpen] = useState(false);
  const [isAskingToSignOut, setIsAskingToSignOut] = useState(false);
  const { note, noteChange } = useSavedNote();
  const shortcutsRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);

  // The button pressed leaves with its page: the focus goes to the way back, and then back to it.
  const turnToShortcuts = (areOpen: boolean) => {
    flushSync(() => setAreShortcutsOpen(areOpen));
    (areOpen ? backRef : shortcutsRef).current?.focus();
  };

  return (
    <>
      <StudioDialog
        labelledBy={headingId}
        onDismiss={areShortcutsOpen ? () => turnToShortcuts(false) : onClose}
        place="settings"
      >
        <div className="flex flex-col gap-4">
          <DialogTitle
            id={headingId}
            title={areShortcutsOpen ? 'Keyboard shortcuts' : 'Settings'}
            before={
              areShortcutsOpen && (
                <IconButton
                  ref={backRef}
                  variant="plain"
                  size="small"
                  label="Back to Settings"
                  tooltip="top"
                  icon={<ChevronLeftIcon />}
                  onClick={() => turnToShortcuts(false)}
                />
              )
            }
            onClose={onClose}
          />
          {areShortcutsOpen ? (
            <KeyboardShortcuts />
          ) : (
            <div className="flex flex-col gap-4">
              <AccountSettings
                email={email}
                onChangePassword={onChangePassword}
                onSignOutEverywhere={() => setIsAskingToSignOut(true)}
              />
              <MapSettings map={map} onSaved={noteChange} />
              <DrawingSettings onSaved={noteChange} />
              <HelpSettings
                shortcutsRef={shortcutsRef}
                onOpenShortcuts={() => turnToShortcuts(true)}
                onOpenSources={onOpenSources}
              />
              <SettingsNote note={note} />
            </div>
          )}
        </div>
      </StudioDialog>
      {/* Beside the window, not in it: an Escape there closes the question alone. */}
      {isAskingToSignOut && (
        <SignOutEverywhere
          signOut={signOutEverywhere}
          onClose={() => setIsAskingToSignOut(false)}
        />
      )}
    </>
  );
}
