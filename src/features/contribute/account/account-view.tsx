import { useQueryClient } from '@tanstack/react-query';
import { Activity, useState } from 'react';

import { messageOf } from './account-message';
import { AccountScreen } from './account-screen';
import { AccountSettingsView } from './account-settings-view';
import { AgreementRow } from './agreement-row';
import { AgreementView } from './agreement-view';
import { ChangePasswordView } from './change-password-view';
import { DeleteAccountView } from './delete-account-view';
import { statsState } from './stats-state';
import { useHeldScreen } from './use-held-screen';
import { accountKeys } from '../api/account-keys';
import { useAccountQuery } from '../api/use-account-query';
import { useMyStatsQuery } from '../api/use-my-stats-query';
import { useProfileQuery } from '../api/use-profile-query';
import { useSignOutMutation } from '../api/use-sign-out-mutation';
import { askAgain, useLoadGiveUp } from '../common/use-load-give-up';
import { consentFactsOf } from '../consent/consent-facts';
import { CONSENT_VERSION } from '../consent/consent-version';
import type { AccountAgreement } from '../consent/use-agreement';
import { SCREENS } from '../navigation/screen-routes';
import { useScreenView } from '../navigation/use-screen-view';
import type { Recording } from '../storage/recording-schema';
import { isNotSent } from '../uploads/upload-rules';
import type { UploadStatus } from '../uploads/upload-state';

interface AccountViewProps {
  /** This phone's saved recordings, so Logout can warn about those not sent yet. */
  recordings: readonly Recording[];
  statusOf: (recording: Recording) => UploadStatus;
  agreement: AccountAgreement;
  /** Opens the consent step's text on Record, as the page moves there. */
  onReadAgreement: () => void;
}

/**
 * Account with its data: the email, the name, the stats, Your recordings and logging out. Account
 * settings opens in its place, so the page fetches the two together, on the Account tab's tap.
 */
export function AccountView({
  recordings,
  statusOf,
  agreement,
  onReadAgreement,
}: AccountViewProps) {
  const history = useScreenView('history');
  const settings = useScreenView('accountSettings');
  const changePassword = useScreenView('changePassword');
  const deleteAccount = useHeldScreen('deleteAccount', accountKeys.deleteAccount());
  const agreementScreen = useHeldScreen('agreement', accountKeys.withdrawal());
  const facts = consentFactsOf(agreement.kept, agreement.record, CONSENT_VERSION);
  // Said once on Account settings, back from a password changed.
  const [isPasswordChanged, setIsPasswordChanged] = useState(false);
  const account = useAccountQuery();
  const profile = useProfileQuery();
  const stats = useMyStatsQuery();
  const queryClient = useQueryClient();
  // Statistics with no answer after a while are said as with no signal, with Try again.
  const statsGiveUp = useLoadGiveUp(!stats.data && !stats.error && stats.fetchStatus !== 'idle');
  const signOut = useSignOutMutation();

  // Inside Account, so their Back returns there, even after a reload. Account settings stays
  // drawn, hidden, under Change password: a change not saved yet, or a save on its way, is still
  // there to come back to.
  if (deleteAccount.isOpen) {
    return <DeleteAccountView onBack={() => deleteAccount.closeTo(SCREENS.accountSettings.hash)} />;
  }
  if (agreementScreen.isOpen && account.data) {
    return (
      <AgreementView
        // Another person signed in under it starts afresh: no answer, nor error, of the last one's.
        key={account.data.id}
        accountId={account.data.id}
        agreement={agreement}
        facts={facts}
        onReadAgreement={() => {
          onReadAgreement();
          agreementScreen.replaceWith(SCREENS.record.hash);
        }}
        onBack={() => agreementScreen.closeTo(SCREENS.accountSettings.hash)}
      />
    );
  }
  if (settings.isOpen || changePassword.isOpen) {
    return (
      <>
        <Activity mode={changePassword.isOpen ? 'hidden' : 'visible'}>
          <AccountSettingsView
            isPasswordChanged={isPasswordChanged}
            agreementRow={<AgreementRow facts={facts} onOpen={agreementScreen.open} />}
            onOpenChangePassword={() => {
              setIsPasswordChanged(false);
              changePassword.open();
            }}
            onOpenDeleteAccount={deleteAccount.open}
            onBack={() => {
              setIsPasswordChanged(false);
              settings.closeTo(SCREENS.profile.hash);
            }}
          />
        </Activity>
        {changePassword.isOpen && (
          <ChangePasswordView
            onBack={() => changePassword.closeTo(SCREENS.accountSettings.hash)}
            onDone={() => {
              setIsPasswordChanged(true);
              changePassword.closeTo(SCREENS.accountSettings.hash);
            }}
          />
        )}
      </>
    );
  }

  return (
    <AccountScreen
      name={profile.data?.name ?? null}
      email={account.data?.email ?? ''}
      stats={statsState(stats.data, stats.error, statsGiveUp.hasGivenUp, () => {
        statsGiveUp.restart();
        void askAgain(queryClient, accountKeys.stats(), stats.refetch);
      })}
      unsentCount={recordings.filter((recording) => isNotSent(statusOf(recording))).length}
      isLoggingOut={signOut.isPending}
      error={messageOf(signOut.error)}
      onOpenHistory={history.open}
      onOpenSettings={settings.open}
      onLogout={() => signOut.mutate()}
      onLogoutAsked={() => signOut.reset()}
    />
  );
}
