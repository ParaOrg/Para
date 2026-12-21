import { useState, type ReactNode } from 'react';

import { Button } from '@/design-system/primitives/button';
import { ButtonLink } from '@/design-system/primitives/button-link';
import { PasswordField } from '@/design-system/primitives/password-field';
import { TextField } from '@/design-system/primitives/text-field';

import { checkSignIn, type SignInFields } from './account-fields';
import { AccountPage } from './account-page';
import paraLogo from './para-logo.svg';
import type { Captcha } from './use-captcha';
import { mapPageHref } from '../toolbar/map-page';

interface SignInScreenProps {
  isBusy: boolean;
  /** One line about the last try, or null. */
  error: string | null;
  captcha: Captcha;
  onSubmit: (fields: SignInFields) => void;
  onCreateAccount: () => void;
  onForgotPassword: () => void;
  /** Continue with Google, under Sign in; left out where the build does not offer it. */
  googleButton?: ReactNode;
}

/**
 * The contributor page for a phone with no account (Figma 4451:7904): email and password, the
 * ways to Create an account and to Forgot password, and back to the public map.
 */
export function SignInScreen({
  isBusy,
  error,
  captcha,
  onSubmit,
  onCreateAccount,
  onForgotPassword,
  googleButton,
}: SignInScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const mapHref = mapPageHref();
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof SignInFields, string>>>({});

  const handleSubmit = () => {
    const checked = checkSignIn({ email, password });
    setFieldErrors(checked.isValid ? {} : checked.errors);
    if (checked.isValid) onSubmit(checked.value);
  };

  return (
    <AccountPage
      title="Welcome Contributor"
      subtitle="Log in with your email and password"
      picture={<img src={paraLogo} alt="Para" className="mb-6 h-16 w-auto" />}
      placement="centre"
      error={error}
      captcha={captcha}
      onSubmit={handleSubmit}
      actions={
        <>
          <Button
            type="submit"
            variant="primary"
            label={isBusy ? 'Signing in…' : 'Sign in'}
            disabled={isBusy || !captcha.isReady}
          />
          {googleButton}
          <Button
            variant="secondary"
            label="Create an account"
            disabled={isBusy}
            onClick={onCreateAccount}
          />
          <Button
            variant="plain"
            label="Forgot password"
            disabled={isBusy}
            onClick={onForgotPassword}
          />
          {/* The Map tab's way back, where the map is on show: signed out, this page draws no tabs. */}
          {mapHref && <ButtonLink variant="plain" label="Go to the map" href={mapHref} />}
        </>
      }
    >
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        value={email}
        error={fieldErrors.email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <PasswordField
        label="Password"
        autoComplete="current-password"
        value={password}
        error={fieldErrors.password}
        onChange={(event) => setPassword(event.target.value)}
      />
    </AccountPage>
  );
}
