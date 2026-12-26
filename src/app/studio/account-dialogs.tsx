import type { Session } from '@supabase/supabase-js';
import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import type { MapCredits } from '@/features/routes/map/use-map-credits';
import {
  AuthDialogs,
  MapSourcesWindow,
  SettingsWindow,
  signOutEverywhere,
  type useAuthFlow,
  type useDrawing,
  type usePasswordRecovery,
  type useSaveFlow,
} from '@/features/studio';

interface AccountDialogsProps {
  session: Session | null;
  auth: ReturnType<typeof useAuthFlow>;
  recovery: ReturnType<typeof usePasswordRecovery>;
  map: MapLibreMap | null;
  /** What is being drawn, if anything: the sign-in over it says what happens to it. */
  draw: ReturnType<typeof useDrawing>;
  /** Opened by the map's ⓘ, and by Settings' Help. */
  credits: MapCredits;
  /** The workshop's toast. */
  setNotice: ReturnType<typeof useSaveFlow>['setNotice'];
}

/**
 * The account dialog the workshop has open, on every map: the Contributors map asks for a sign-in
 * too. A password change and Settings wait while a reset is up. The map's data sources are here
 * with them, as Settings leads there.
 */
export function AccountDialogs({
  session,
  auth,
  recovery,
  map,
  draw,
  credits,
  setNotice,
}: AccountDialogsProps) {
  const { isSignedIn, isSigningIn, isChangingPassword, isSettingsOpen, isResetting } = auth;
  const { closeAccountDialog } = auth;
  const { drawing: isDrawing } = draw;
  const email = session?.user.email ?? null;

  // The session arrives by itself, some time after Sign in: once the sign-in card has gone for one.
  const wasSigningIn = useRef(false);
  useEffect(() => {
    if (wasSigningIn.current && !isSigningIn && isSignedIn && isDrawing) {
      setNotice({ kind: 'success', text: 'Signed in. Your drawing is still here.' });
    }
    wasSigningIn.current = isSigningIn;
  }, [isSigningIn, isSignedIn, isDrawing, setNotice]);

  const handleSignInDismiss = () => {
    closeAccountDialog();
    if (!isDrawing) return;
    setNotice({ kind: 'success', text: 'Not saved yet. Your drawing is still open.' });
  };
  const handleOpenSources = () => {
    closeAccountDialog();
    credits.open();
  };

  return (
    <>
      <AuthDialogs
        isSigningIn={isSigningIn}
        wasSignedIn={auth.wasSignedIn}
        isDrawing={isDrawing}
        onSignInDismiss={handleSignInDismiss}
        resettingFor={isResetting ? recovery.accountId : null}
        isInvite={recovery.isInvite}
        onResetDone={recovery.done}
        changingPasswordFor={isChangingPassword && !isResetting ? email : null}
        onPasswordDone={closeAccountDialog}
      />
      {isSettingsOpen && !isResetting && (
        <SettingsWindow
          email={email ?? ''}
          map={map}
          onChangePassword={auth.openPasswordChange}
          onOpenSources={handleOpenSources}
          signOutEverywhere={signOutEverywhere}
          onClose={closeAccountDialog}
        />
      )}
      {credits.state === 'open' && <MapSourcesWindow credits={credits} />}
    </>
  );
}
