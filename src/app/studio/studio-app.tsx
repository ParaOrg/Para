import { useState } from 'react';

import {
  NotEditor,
  SignIn,
  StudioSessionProvider,
  skipSignInForTests,
  useEditorSession,
  usePasswordRecovery,
} from '@/features/studio';

import { isAdmittedAfter, isAdmittedAtStart, studioScreenOf } from './studio-door';
import { StudioPages } from './studio-pages';
import { Workshop } from './workshop';

/**
 * The editor at /studio/. Signed out, the page is only its front door: the
 * map, the drawing tools and everything that writes appear once an editor
 * signs in. A drawing in progress survives on this device either way.
 *
 * The door guards the way in, not the room. If the session ends later —
 * signed out in another tab, a refresh that stops working — the workshop
 * stays on screen with whatever is half-typed, and the next save asks for
 * sign-in again. Swapping it for the door would throw that work away.
 *
 * Only an editor's account comes through (useEditorSession). Any other, such
 * as a contributor's, is signed out of the studio as soon as it is known, and
 * told so over the door, or over the workshop when it signed in from there.
 *
 * The room is `Workshop`, beside this file (workshop.tsx); the door is all
 * this file holds.
 */
export function StudioApp() {
  const { session, isTurnedAway, dismiss } = useEditorSession();
  // Read on the very first render, before supabase-js consumes the reset link.
  const recovery = usePasswordRecovery();
  // A page that skips the door for tests is through it from the start (studio-door.ts).
  const [admitted, setAdmitted] = useState(() => isAdmittedAtStart(skipSignInForTests()));
  const notice = isTurnedAway ? <NotEditor onSignInAgain={dismiss} /> : null;
  // Once through the door, the editor stays admitted: set during render, the
  // way React adjusts state to a prop, so no frame shows the door after it.
  if (isAdmittedAfter(admitted, session) !== admitted) setAdmitted(true);
  const screen = studioScreenOf(session, admitted);

  // Still restoring a saved session: show nothing rather than flash the door.
  if (screen === 'loading') {
    return (
      <div className="grid h-full place-items-center bg-para-surface-page">
        <p className="text-sm text-para-text-secondary">Loading…</p>
      </div>
    );
  }

  if (screen === 'door') {
    return (
      <div className="relative h-full w-full bg-surface">
        {notice ?? (
          <SignIn
            title="Studio sign in"
            notice={recovery.error ? `Reset link problem: ${recovery.error}` : null}
          />
        )}
      </div>
    );
  }

  return (
    <>
      <StudioSessionProvider session={session}>
        <StudioPages>
          <Workshop session={session ?? null} recovery={recovery} />
        </StudioPages>
      </StudioSessionProvider>
      {notice}
    </>
  );
}
