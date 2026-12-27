import { useId } from 'react';

import { Button } from '@/design-system/primitives/button';

import { SettingsRow } from './settings-row';
import { SettingsSection } from './settings-section';

interface AccountSettingsProps {
  email: string;
  onChangePassword: () => void;
  /** Asks first: it reaches every device. */
  onSignOutEverywhere: () => void;
}

/** Settings' Account: who is signed in, the password, and signing out everywhere. */
export function AccountSettings({
  email,
  onChangePassword,
  onSignOutEverywhere,
}: AccountSettingsProps) {
  const passwordId = useId();
  const everywhereId = useId();
  return (
    <SettingsSection title="Account">
      <div>
        <p className="text-xs/4 font-medium text-para-text-secondary">Signed in as</p>
        <p className="text-base/6 font-semibold wrap-anywhere text-para-text-primary">{email}</p>
      </div>
      <SettingsRow titleId={passwordId} title="Change password">
        <Button
          variant="secondary"
          size="small"
          label="Change"
          aria-describedby={passwordId}
          onClick={onChangePassword}
        />
      </SettingsRow>
      <SettingsRow
        titleId={everywhereId}
        title="Sign out on all devices"
        detail="Every phone and computer, this one too"
      >
        <Button
          variant="secondary"
          size="small"
          label="Sign out"
          aria-describedby={everywhereId}
          onClick={onSignOutEverywhere}
        />
      </SettingsRow>
    </SettingsSection>
  );
}
