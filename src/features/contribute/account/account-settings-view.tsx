import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { useBackLayer } from '@/shared/hooks/use-back-layer';

import { messageOf } from './account-message';
import { AccountSettingsScreen } from './account-settings-screen';
import { accountKeys } from '../api/account-keys';
import { ACCOUNT_MESSAGES } from '../api/account-problem';
import { useAccountQuery } from '../api/use-account-query';
import { useProfileQuery } from '../api/use-profile-query';
import { useUpdateProfileMutation } from '../api/use-update-profile-mutation';
import { askAgain, useLoadGiveUp } from '../common/use-load-give-up';

// Keep Para recording and Share ride diagnostics exist in the Android app's build only: the web
// build never builds the native chunks they open.
const IS_NATIVE_BUILD = import.meta.env.MODE === 'apk';
const KEEP_RECORDING_FAILED = 'Para could not open your phone’s settings. Try again.';
const SHARE_DIAGNOSTICS_FAILED = 'Para could not open sharing. Try again.';

interface AccountSettingsViewProps {
  /** The password was just changed, on Change password. */
  isPasswordChanged: boolean;
  agreementRow: ReactNode;
  onOpenChangePassword: () => void;
  onOpenDeleteAccount: () => void;
  onBack: () => void;
}

/**
 * Account settings with its data: the stored name and number, and saving them. Your agreement,
 * Change password and Delete account are screens of their own.
 */
export function AccountSettingsView({
  isPasswordChanged,
  agreementRow,
  onOpenChangePassword,
  onOpenDeleteAccount,
  onBack,
}: AccountSettingsViewProps) {
  // The phone's Back is the screen's back arrow. Hidden under Change password (an Activity), it
  // lets go, and takes Back again on top as it shows.
  useBackLayer(true, onBack);
  const account = useAccountQuery();
  const profile = useProfileQuery();
  const queryClient = useQueryClient();
  // A profile with no answer after a while is said as with no signal, with Try again.
  const giveUp = useLoadGiveUp(!profile.data && !profile.isError && profile.fetchStatus !== 'idle');
  const update = useUpdateProfileMutation();
  const [keepRecordingError, setKeepRecordingError] = useState<string | null>(null);
  const [shareDiagnosticsError, setShareDiagnosticsError] = useState<string | null>(null);

  const handleOpenKeepRecording = () => {
    setKeepRecordingError(null);
    Promise.all([import('../native/native-permissions'), import('../native/keep-recording-makers')])
      .then(async ([permissions, makers]) => {
        // The maker's own screen first, as Keep Para recording opens it at the first Start.
        const { manufacturer } = await permissions.readDeviceInfo();
        await permissions.openAutostartSettings(makers.brandOf(manufacturer));
      })
      .catch((error: unknown) => {
        console.warn('The phone’s Autostart settings could not be opened.', error);
        setKeepRecordingError(KEEP_RECORDING_FAILED);
      });
  };

  const handleShareDiagnostics = () => {
    setShareDiagnosticsError(null);
    import('../native/ride-notice')
      .then((module) => module.shareRideDiagnostics())
      .catch((error: unknown) => {
        console.warn('The ride diagnostics could not be shared.', error);
        setShareDiagnosticsError(SHARE_DIAGNOSTICS_FAILED);
      });
  };

  return (
    <AccountSettingsScreen
      email={account.data?.email ?? ''}
      profile={profile.data ?? null}
      loadError={giveUp.hasGivenUp ? ACCOUNT_MESSAGES.offline : messageOf(profile.error)}
      isSaving={update.isPending}
      saveError={messageOf(update.error)}
      isPasswordChanged={isPasswordChanged}
      agreementRow={agreementRow}
      onRetry={() => {
        giveUp.restart();
        void askAgain(queryClient, accountKeys.profile(), profile.refetch);
      }}
      onSave={(fields) => update.mutate(fields)}
      onOpenChangePassword={onOpenChangePassword}
      onOpenDeleteAccount={onOpenDeleteAccount}
      onOpenKeepRecording={IS_NATIVE_BUILD ? handleOpenKeepRecording : undefined}
      keepRecordingError={keepRecordingError}
      onShareDiagnostics={IS_NATIVE_BUILD ? handleShareDiagnostics : undefined}
      shareDiagnosticsError={shareDiagnosticsError}
      onBack={onBack}
    />
  );
}
