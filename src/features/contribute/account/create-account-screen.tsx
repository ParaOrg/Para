import { useState, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import { PhoneField } from '@/design-system/primitives/phone-field';
import { TextField } from '@/design-system/primitives/text-field';

import { checkSignUp, type SignUpDetails, type SignUpFields } from './account-fields';
import { AccountPage } from './account-page';
import { PHONE_LABEL } from './create-account-words';
import { EmailUse } from './email-use';
import { NewPasswordField } from './new-password-field';
import type { Captcha } from './use-captcha';
import { PRIVACY_POLICY_URL } from '../consent/consent-words';

interface CreateAccountScreenProps {
  isBusy: boolean;
  /** One line about the last try, or null. */
  error: string | null;
  captcha: Captcha;
  onSubmit: (details: SignUpDetails) => void;
  /** The back arrow: to Sign in. */
  onBack: () => void;
  /** Continue with Google, under Continue; left out where the build does not offer it. */
  googleButton?: ReactNode;
}

/** Make an account (Figma 5425:3915): name, email, password, and a phone number if they like. */
export function CreateAccountScreen({
  isBusy,
  error,
  captcha,
  onSubmit,
  onBack,
  googleButton,
}: CreateAccountScreenProps) {
  const [fields, setFields] = useState<SignUpFields>({
    name: '',
    email: '',
    phone: '',
    password: '',
  });
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof SignUpFields, string>>>({});

  const handleChange = (key: keyof SignUpFields) => (value: string) =>
    setFields((current) => ({ ...current, [key]: value }));

  const handleSubmit = () => {
    const checked = checkSignUp(fields);
    setFieldErrors(checked.isValid ? {} : checked.errors);
    if (checked.isValid) onSubmit(checked.value);
  };

  return (
    <AccountPage
      title="Create an account"
      onBack={onBack}
      isBackDisabled={isBusy}
      error={error}
      captcha={captcha}
      onSubmit={handleSubmit}
      actions={
        <>
          <Button
            type="submit"
            variant="primary"
            label={isBusy ? 'Creating account…' : 'Continue'}
            disabled={isBusy || !captcha.isReady}
          />
          {googleButton}
        </>
      }
    >
      <TextField
        label="Name"
        autoComplete="name"
        value={fields.name}
        error={fieldErrors.name}
        onChange={(event) => handleChange('name')(event.target.value)}
      />
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        value={fields.email}
        error={fieldErrors.email}
        onChange={(event) => handleChange('email')(event.target.value)}
      />
      <NewPasswordField
        label="Password"
        value={fields.password}
        error={fieldErrors.password}
        onChange={(event) => handleChange('password')(event.target.value)}
      />
      <PhoneField
        label={PHONE_LABEL}
        autoComplete="tel-national"
        value={fields.phone}
        error={fieldErrors.phone}
        onChange={(event) => handleChange('phone')(event.target.value)}
      />
      <EmailUse policyUrl={PRIVACY_POLICY_URL} />
    </AccountPage>
  );
}
