# Sign in with Google for Para accounts

Status: needs-triage

The owner asked for Google sign-in ("we will be using gmail too! / por google authentication") as its own batch, after the Map/Record/Account tabs (#1559) and email confirmation (#1566). This ticket is the plan. The web code it describes is built behind a flag that is off (`VITE_GOOGLE_SIGN_IN`), so nothing changes in production until the owner has done the setup under **The owner's steps** and turns the flag on.

Supabase behaviour below is quoted from Supabase's own docs as of 2026-12-18, linked where it is used. Nothing here was read from, or changed in, the live project.

## How accounts work today

- A contributor's phone starts as an anonymous Supabase user. Its uploads belong to that user.
- Create an account turns that same user into an account (email and password, then a 6-digit code while Confirm email is on), so the uploads are the account's without moving.
- Signing in to an account made elsewhere moves the anonymous user's uploads with a claim: `begin_claim` before the sign-in, `finish_claim` as the account after it (`features/contribute/api/earlier-identity.ts`).
- The contributor page's client reads no session from its address (`detectSessionInUrl: false`), and `account/clear-auth-result.ts` takes any auth answer out of the address before the page reads its screen.
- The Android app is the same page inside a Capacitor shell, served from `https://localhost` on the phone (ADR 0006). No link can reach that address.
- The public map carries no Supabase code (`scripts/checks/check-build.mjs`).

## The web flow

### Which call

Supabase offers two ways in, and the plan uses both:

- **`linkIdentity({ provider: 'google' })`** joins a Google identity to the user who is signed in. On an anonymous user it makes that user permanent, under the same id. That is how an anonymous user with uploads keeps them without a claim, exactly as Create an account does by email. It needs **Manual linking** turned on in the project, which Supabase still calls beta. ([Anonymous sign-ins: Link an OAuth identity](https://supabase.com/docs/guides/auth/auth-anonymous#link-an-oauth-identity), [Identity linking: Manual linking (beta)](https://supabase.com/docs/guides/auth/auth-identity-linking#manual-linking-beta))
- **`signInWithOAuth({ provider: 'google' })`** signs in to the Google account's own user. If no user has that Google identity, Supabase's **automatic linking** looks for a user with the same email and joins the identity to it; otherwise it makes a new user. ([Identity linking: Automatic linking](https://supabase.com/docs/guides/auth/auth-identity-linking#automatic-linking))

Which one the page calls:

| The phone | What Continue with Google does |
| --- | --- |
| Anonymous (it has recorded or uploaded) | `linkIdentity`. Its uploads stay its own: no claim, no move. |
| Anonymous, and joining failed on this page, or the project has Manual linking off (`manual_linking_disabled`) | `begin_claim`, then `signInWithOAuth`; on the way back the claim is bound to whichever account signed in and finished, as a password sign-in does. |
| No user at all (signed out) | `signInWithOAuth`. Nothing to claim. |

### When that Google account already belongs to another Para account

`linkIdentity` cannot join an identity another user has: Supabase answers `identity_already_exists` ("The identity to which the API relates is already linked to a user", [Auth error codes](https://supabase.com/docs/guides/auth/debugging/error-codes)). The answer comes back in the address, as every OAuth error does ([Redirect URLs: Error handling](https://supabase.com/docs/guides/auth/redirect-urls#error-handling)).

The page then says: "That Google account has a Para account. Tap Continue with Google again to log in." The next tap signs in with a claim, so the anonymous user's uploads move to that account. The person confirms it with a tap rather than being sent to Google twice without a word; Google usually skips its consent screen the second time.

A join whose Google email is already another account's (but whose Google identity is not) is not documented. The page treats `email_exists` and `user_already_exists` the same way, and treats any other failed join as "try again", which then signs in with a claim. **To confirm on a staging backend before launch** (`.scratch/staging-backend/`): what Supabase answers for that join.

### Without Manual linking

Everything still works: the page sees `manual_linking_disabled` before leaving and signs in with a claim at once. The only difference is that a new Google account made from an anonymous phone gets a new user id, and the old anonymous user is left empty (as after any password sign-in today). **Recommendation: turn Manual linking on**, for the same-id path that matches Create an account. It is beta; if the owner would rather not, leave it off and nothing breaks.

## The return to `/contribute/`

The page uses Supabase's **PKCE flow** ([PKCE flow](https://supabase.com/docs/guides/auth/sessions/pkce-flow)): Google's answer comes back as `?code=…`, a one-time code good for 5 minutes, which only the browser that started the sign-in can turn into a session, because it holds the matching code verifier. No token ever appears in the address.

1. **Leaving.** The phone keeps a mark in `localStorage` (`para.contributor-google`: link or sign-in, the claim token if any, the time). The client is made with `flowType: 'pkce'` when the flag is on, so `linkIdentity` / `signInWithOAuth` store the verifier. `redirectTo` is `<this origin>/contribute/`.
2. **Coming back.** As the contributor feature loads, `clear-auth-result.ts` first keeps the answer in memory (`api/oauth-return.ts`), then clears the address as it already does (`code` and `error` are added to the keys it clears).
3. **Finishing.** The first call for the client (`requireClient`) waits for `finishGoogleReturn` (`api/google-return.ts`). It uses the answer only if this phone marked a Google sign-in in the last 10 minutes, so an email link's code is never exchanged, keeping "the page never signs in from an email's address" true. A trip given up on (Back from Google's page) must not leave that mark for an email link to find: a mark from an earlier page is dropped when a page that opened with no answer in its address first asks for the client (before anything could use or replace the mark), and any mark is dropped whenever a sign-up's email, whose link comes back here, is sent or sent again. (Forgot password's email gives no address of this page to come back to.) It calls `exchangeCodeForSession(code)`, then binds and finishes the claim if there was one. The account query then sees the new session: an account with its name goes straight to Start, and a new one goes to the existing profile step (name and number).
4. **Errors**, in the Sign in page's red line, with plain messages:
   - taken (`identity_already_exists`, `email_exists`): the message above;
   - turned down at Google (`access_denied`), an expired or unknown code (`flow_state_expired`, `flow_state_not_found`), or a missing verifier: "Google sign-in didn't finish. Try again, or use your email.";
   - no signal during the exchange: the page's usual no-signal line.

`detectSessionInUrl` stays `false`: the page decides when a code is its own.

Turning the flag on also switches the email flows to PKCE. The emailed **codes** are unchanged; an email **link** then lands with `?code=` instead of `#access_token=`, and the page clears it either way. **To confirm on staging when the flag goes on:** a sign-up's code and its "opened the link" line still finish the account.

## The Android app

Google refuses sign-in inside an embedded WebView, so the app cannot simply open Google in its own page. And Supabase's redirect can only go to an address the phone can open.

| Option | How | Cost |
| --- | --- | --- |
| **A. Web only at first** | The button is hidden in the app (`isNativeApp()`); the app keeps email sign-in. | None. App users who want Google sign in on the website, then in the app by email (a Google-made account has no password until "Forgot password" sets one). |
| B. Custom Tab and an App Link | Open Supabase's authorize URL in a Chrome Custom Tab (`@capacitor/browser`); return to a verified App Link such as `https://www.para-commute.org/app-auth/` (an Android `intent-filter` with `autoVerify`, and `/.well-known/assetlinks.json` on the site with the app's signing key's SHA-256), caught with `@capacitor/app`'s `appUrlOpen`, then the same `exchangeCodeForSession` (the verifier is in the app's own storage). A path of its own, so the website's `/contribute/` return never opens the app. | Two official Capacitor plugins (new dependencies, need the owner's OK); a new file on the site; the release key's fingerprint; a custom scheme (`ph.para.contributor://auth`) is simpler but any app can claim it. |
| C. Native Google sign-in | Android's Credential Manager through a plugin (candidates: `@capgo/capacitor-social-login`; `@codetrix-studio/capacitor-google-auth` is no longer maintained), then `signInWithIdToken` / `linkIdentity({ provider: 'google', token })` ([Identity linking: native](https://supabase.com/docs/guides/auth/auth-identity-linking#link-identity-with-native-oauth-id-token)). | Best on a phone (Google's own account sheet, no browser), but a third-party native plugin, an Android OAuth client in Google Cloud with the app's SHA-1 for debug and release, and its client id added in Supabase. |

**Recommendation: A now.** Then B when the app needs it, because it reuses this web flow and Capacitor's own plugins. Consider C only if the browser hop proves a problem for contributors.

## The studio

**Recommendation: not now.** Editors are a few invited people who already sign in with a password, Turnstile and a reset flow. Google there would be a small change (the same client option and code exchange), but it adds a second way into the one place that writes the map, for no one who asked. Note that editor access is decided by the editor role, not by how someone signs in: turning on the Google provider for contributors lets any Google account become a Supabase user, which row security already handles (an anonymous phone is a user too).

## The owner's steps

Secrets never pass through chat or the repo: the client secret goes from Google's page straight into Supabase's.

**1. Google Cloud: the OAuth client.** In [Google Auth Platform](https://console.cloud.google.com/auth/overview), in a Google Cloud project for Para (create one if needed):

1. **Branding:** app name `Para`, a support email, the logo if wanted, the home page `https://www.para-commute.org`, the privacy policy link (see Risks), and under **Authorised domains** `para-commute.org` (add `para.ph` once it is live). Check in [Supabase's Google guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) whether it also asks for the project's own domain here (`smzwbqxttdyvohuizynl.supabase.co`, the host of the callback in step 1.4); it may.
2. **Audience:** User type **External**. Then **Publish app** (In production); while in Testing, only listed test users can sign in.
3. **Data access (scopes):** `openid` (add it), `.../auth/userinfo.email` and `.../auth/userinfo.profile` (there by default). Nothing else: other scopes need Google's review. ([Supabase: Sign in with Google, Setup required scopes](https://supabase.com/docs/guides/auth/social-sign-in/auth-google#setup-required-scopes))
4. **Clients → Create client → Web application**, named `Para web`:
   - **Authorised JavaScript origins:** leave empty. They are for Google's own button and scripts running in Para's page; this flow never runs Google's code in the page, it sends the browser to Supabase, which sends it to Google.
   - **Authorised redirect URIs:** exactly one, Supabase's callback: `https://smzwbqxttdyvohuizynl.supabase.co/auth/v1/callback` (also shown on Supabase's Google provider page). This is the only address Google ever sends anyone back to, whichever of Para's sites they started on; which site they land on after that is Supabase's list in step 2.3.
   - **Create.** Keep the page open for step 2.

**2. Supabase: the provider.** In the Para project's dashboard:

1. **Authentication → Sign In / Providers → Google:** turn it on, paste the **Client ID** and **Client Secret** from step 1, and save. Leave "Skip nonce check" off.
2. **Authentication → Sign In / Providers → Allow manual linking:** on (recommended above; optional).
3. **Authentication → URL Configuration → Redirect URLs:** each address the page sends people back to must match an entry here. **Without a match, Supabase sends the person to the Site URL (production) instead, and the sign-in fails without a word:** production's page has no mark of the trip, so it never uses the code.
   - Production: `https://www.para-commute.org/contribute/` (exact, as Supabase recommends for production, [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)).
   - Staging (`https://staging-para.para-ph-info.workers.dev/contribute/`) and every branch preview (`https://<branch>-para.para-ph-info.workers.dev/contribute/`): the one entry `https://*-para.para-ph-info.workers.dev/**`, which the owner is already adding for the email work, covers both. Nothing more to add for them.
   - Local: `http://localhost:5173/contribute/`.
   - Once para.ph is live: `https://para.ph/contribute/` and `https://www.para.ph/contribute/`.

   The Site URL stays as it is.

**3. Para: the flag.** Tell the coordinator the setup is done. A session then adds `VITE_GOOGLE_SIGN_IN=1` to `.env.production` (not `.env.apk`) in a pull request. **Staging and production both build from `.env.production`**: there is no staging-only switch, so once that pull request is in `staging`, the button reaches production with the next `staging` → `main` release. Check it on staging before that release, and hold the release (or take the line out again) if it is not ready.

When the domain moves to para.ph: add it to Google's authorised domains (step 1.1) and its addresses to Supabase (step 2.3) before the switch. A [Supabase custom domain](https://supabase.com/docs/guides/platform/custom-domains) (for example `auth.para.ph`, a paid add-on) would make Google's consent screen say `para.ph` instead of `smzwbqxttdyvohuizynl.supabase.co`, which Supabase recommends against phishing. It would also change the redirect URI in step 1.4.

## Risks

- **Account takeover by matching email.** Automatic linking joins a Google sign-in to the user with the same email ([Identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking#automatic-linking)). Supabase does this only for verified emails and drops unconfirmed identities from the user it joins. But accounts made **before Confirm email was on** (#1566) never proved their email. Someone could have registered another person's Gmail with a password; when the real owner of that Gmail signs in with Google, they land in that account, and the person who made it keeps the password. Before the flag goes on: the coordinator lists accounts made before Confirm email went on (a read the owner runs or approves, never from a session), and the owner decides whether to ask them to confirm or to reset them. The same matching works the other way, which is the good case: a contributor with a password account who taps Google gets their own account.
- **Google-made accounts have no password.** Email sign-in for them fails with "Wrong email or password"; "Forgot password" sets one. Create an account with that email answers "That email already has an account". Worth a line in the owner's help text later.
- **Rate limits.** Supabase's sign-in and sign-up limits are per IP address ([Production checklist: rate limits](https://supabase.com/docs/guides/deployment/going-into-prod)). Philippine mobile carriers put many phones behind one address (carrier-grade NAT), so a busy hour on one carrier could reach them. Check the project's numbers under Authentication → Rate limits before a launch push. The paid plan raises them.
- **Privacy text.** Google sends Para the person's name, email address and profile picture link, which Supabase stores with the user. The consent text and any privacy page must say so, and say that Para keeps no Google password or token after sign-in. Google's consent screen links to the privacy policy (step 1.1), so one is needed before publishing the app in Google Cloud.
- **The flag before the setup.** With the provider off, `linkIdentity` fails in the page with a plain message, but `signInWithOAuth` sends the browser to Supabase, which shows a bare error page. Turn the flag on only after step 2.
- **Manual linking is beta.** If Supabase changes it, the page falls back to the claim path by itself (`manual_linking_disabled`).
- **The claim's 10 minutes.** A sign-in with a claim must come back within the claim token's 10 minutes, or the uploads stay on the old anonymous user (as when a password sign-in's claim expires). The PKCE code itself lasts 5 minutes.

## What is built (this branch)

- `features/contribute/api/env.ts`: `isGoogleSignInOn` (`VITE_GOOGLE_SIGN_IN=1`), off by default. It sits with the contributor page's other values, not in `shared/config/env.ts`: the page's core chunk takes in what its modules import, and a shared module pulled in there would bring the contributor page onto the public map (`check-build.mjs` caught it).
- `features/contribute/api/`: `google-sign-in.ts` (leaving), `google-return.ts` (coming back), `google-attempt.ts` (the mark), `oauth-return.ts` (the address's answer), the mutation and problem hooks; `require-client.ts` waits for the return; `contribute-client.ts` uses PKCE with the flag on.
- `features/contribute/account/`: `ContinueWithGoogle`, a stand-in in the page's Secondary button, on Sign in and Create an account, hidden in the Android app. No Google logo is in the repo; the owner draws the button.
- Tests: `tests/unit/google-sign-in-test.mjs`, `tests/e2e/google-sign-in-test.mjs` against the stand-in's new Google endpoints, and stories. The CI job that runs the browser suite with the flag on is its own pull request, which merges after this one (a `.github/` change merges alone).

## Comments
