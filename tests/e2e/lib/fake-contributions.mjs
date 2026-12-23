// The contributor page's slice of Supabase, in memory, for the browser suites:
// an anonymous sign-in, save_contribution and a phone deleting its own
// contribution (and reading its own back, the columns it asks for), answered as GoTrue and
// PostgREST answer. Every request to
// *.supabase.co lands here, so no suite ever reaches the live project; one this
// stand-in does not know is answered 501 and counted in `unknown`.
//
// The accounts of the contributor page, too: an anonymous user made an account of (PUT /user,
// which keeps its id), the token renewed (a renewed token is the one that no longer says
// anonymous, as in GoTrue), a password sign-in, a sign-out (the scopes it was asked for are in
// `fake.logouts`), get_profile, and set_profile, which refuses a user that is not an account,
// as migration 01 does. `fake.users` holds them, by id.
//
// The claim of an anonymous phone's uploads by the account it signs in to, as migration 01's
// begin_claim and finish_claim answer: a one-time token for an anonymous user, which an account
// presents to take over that user's contributions (the count moved is the answer; the same token
// again answers 0; a token already used by another account, or one never made, is bad_token).
// `fake.claims` lists the calls in order ('begin_claim', 'password', 'finish_claim') and
// `fake.tokens` holds the tokens by value.
//
// A password reset by emailed code, as GoTrue answers: POST /recover sends a code to an account's
// email (and, to give nothing away, answers the same for an address with none), POST /verify with
// type 'recovery' signs in with the newest unused code, and a password-only PUT /user changes the
// password (the same one again is 422 same_password). `fake.codes` maps an email to its newest
// code, `fake.recoveries` counts the sends.
//
// Supabase's "Confirm email", when `fake.isConfirmEmailOn`: an anonymous user given an email keeps
// it waiting (`pendingEmail`), stays anonymous and is sent a code (`fake.codes`, counted in
// `fake.emailChanges`); POST /verify with type 'email_change' and that code makes it the account,
// as does `fake.openEmailLink(email)`, the link in the same email, which spends the code. A
// password sent with the email is set, as GoTrue sets one for an anonymous user given an email
// with it; one sent alone by an anonymous user is refused. The email given again sends a new code;
// POST /resend answers 200 and sends nothing for an anonymous user, as GoTrue finds the user by
// the email it already has. GET /user says the waiting email (`new_email`).
//
// Continue with Google, as GoTrue answers it under the PKCE flow: GET /user/identities/authorize
// (the page's fetch, with the user's token) joins Google to that user, and is answered 404
// manual_linking_disabled unless `fake.isManualLinkingOn`, and sends the page to
// /auth/v1/fake-google; GET /authorize (the page leaving for it) signs in. Either stands in for
// Google's consent and Supabase's callback at once: the person picks `fake.google` ({ sub, email })
// and is sent back to the redirect with a one-time code, or with an error in the query and the
// fragment, as GoTrue redirects one. /authorize answers that redirect itself: a page sent on by a
// fulfilled redirect asks the next address past the stand-in, so it must leave this host at once.
// A join of a Google account another user has is identity_already_exists, and of one whose email
// another account has, email_exists; a sign-in finds the user that has the Google account, else
// the account with its email (Supabase's automatic linking), else makes one.
// POST /token?grant_type=pkce turns the code into that user's session only with the verifier whose
// SHA-256 is the challenge the trip began with. `fake.googleUsers` maps a Google sub to its user,
// `fake.googleTrips` lists the trips ('link' or 'sign-in') in order.
//   google = 'cancel'          the person turns Google's consent down: access_denied
//
// What each account agreed to, and give_consent, are in fake-consent.mjs: agreed, unless a suite says
// otherwise.
//
// Faults, set on `fake.next` before the request they are for:
//   recover = 'rateLimit'      POST /recover is answered 429 over_email_send_rate_limit
//   verify = 'expired'         POST /verify is answered 403 otp_expired whatever the code
//   verify = 'hold'            POST /verify waits until `fake.release()` (a code check in flight)
//   signupDisabled the sign-in is answered 422, as with sign-ups turned off
//   passwordSignIn = 'offline'  the password sign-in fails as with no signal
//   updateUser = 'emailTaken'   the upgrade to an account is answered 422 email_exists
//   updateUser = 'hold'         the upgrade waits until `fake.release()` (a sign-up in flight)
//   updateUser = 'emailRateLimit' an email given is answered 429 over_email_send_rate_limit, as
//                 within the project's cool-down after the last email
//   profile = 'offline'         set_profile fails as with no signal
//   stats = 'offline'           get_my_stats fails as with no signal
//   deleteAccount = 'offline'   delete_my_account fails as with no signal
//   deleteAccount = 'hold'      delete_my_account waits until `fake.release()` (a delete in flight)
//   deleteAccount = 'lostAnswer' delete_my_account deletes, then the answer is lost on the way back
//   deleteAccount = 'ownsMapRows' delete_my_account is refused P0001 owns_map_rows, as the migration
//                 does for an account that still owns rows of the map
//   deleteAccount = 'notAnAccount' delete_my_account is refused 42501 not_an_account
//   logout = 'hold'             the sign-out waits until `fake.release()` (a Logout in flight)
//
// get_my_stats answers `fake.stats`, the account's numbers as one row; left null, the function is
// not there (404 PGRST202), as before its migration is applied. get_my_uses answers `fake.uses`,
// the rows as migration my_contribution_uses gives them (none by default).
//   offline       the save request fails as with no signal
//   lostAnswer    the save is stored, then the answer is lost on the way back
//   hold          the save waits until `fake.release()` (an upload in flight)
//   refuse        the save is refused: 'bad_points' (never taken) or 'day_cap'
//   removeOffline the delete fails as with no signal
//   `isEditor` on a user: row security lets it read and delete every contribution, as an editor's.
//   list = 'offline' | 'hold'   reading the account's contributions fails as with no signal (until
//                 `delete fake.next.list`), or waits until `fake.release()`
//   beginClaim = 'notAnonymous' begin_claim is answered 42501 not_anonymous, as for a stale token
//   finishClaim = 'offline'    finish_claim fails as with no signal, before it acts
//   finishClaim = 'lostAnswer' finish_claim acts, then the answer is lost on the way back
//   finishClaim = 'expired'    finish_claim is answered token_expired
//   finishClaim = 'forgotten'  the server's day-old cleanup has deleted the used tokens first

import { createHash } from 'node:crypto';

import { consentAnswer, consentState, hasWithdrawn } from './fake-consent.mjs';

const json = (route, status, body) =>
  route.fulfill({
    status,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify(body),
  });

/**
 * A GoTrue session. Its token says anonymous (`fake-<id>`) until it is renewed
 * (`fake-<id>.account`), the way a real token's claim does.
 */
export const session = (userId, { email = null, isAccount = false } = {}) => ({
  access_token: isAccount ? `fake-${userId}.account` : `fake-${userId}`,
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: `refresh-${userId}`,
  user: {
    id: userId,
    aud: 'authenticated',
    role: 'authenticated',
    is_anonymous: !isAccount,
    ...(email ? { email } : {}),
    app_metadata: {},
    user_metadata: {},
    created_at: new Date().toISOString(),
  },
});

/**
 * get_my_stats's one row, as migration account_stats answers it, from the few numbers a suite sets:
 * `{ rides, distanceM, movingS, standingS, walkM, rideM }`, the rest zero.
 */
/** The vehicles the contribution table takes (migration contribution_fare). */
const DATABASE_VEHICLES = [
  'jeep',
  'e_jeep',
  'uv_express',
  'bus',
  'train',
  'ferry',
  'tricycle',
  'other',
];

function statsRow({
  rides = 0,
  distanceM = 0,
  movingS = 0,
  standingS = 0,
  walkM = 0,
  rideM = 0,
  jeepRides = 0,
  eJeepRides = 0,
  uvExpressRides = 0,
  busRides = 0,
  trainRides = 0,
  ferryRides = 0,
  tricycleRides = 0,
  farePhpTotal = 0,
  fareRecordings = 0,
}) {
  return {
    rides,
    distance_m: distanceM,
    moving_s: movingS,
    standing_s: standingS,
    walk_m: walkM,
    ride_m: rideM,
    walk_s: 0,
    ride_s: 0,
    hinto_s: 0,
    marks: 0,
    jeep_rides: jeepRides,
    e_jeep_rides: eJeepRides,
    uv_express_rides: uvExpressRides,
    bus_rides: busRides,
    train_rides: trainRides,
    ferry_rides: ferryRides,
    tricycle_rides: tricycleRides,
    other_rides: 0,
    active_days: 0,
    first_ride_at: null,
    longest_ride_m: null,
    longest_ride_moving_s: null,
    routes_helped: 0,
    hintuans_helped: 0,
    fare_php_total: farePhpTotal,
    fare_recordings: fareRecordings,
  };
}

/** Routes `page`'s Supabase requests to a fresh stand-in. Register after any other https route. */
export async function fakeContributions(page) {
  const fake = {
    /** The contributions stored, by id, each with the phone that sent it. Delete one to play an editor. */
    rows: new Map(),
    /**
     * Accounts and anonymous users, by id: { email, password, isAccount, profile }. One made an
     * account on the page is `isNew` too: it has not been asked about consent (fake-consent.mjs).
     */
    users: new Map(),
    signIns: 0,
    passwordSignIns: 0,
    /** The scope of each sign-out the page sent: 'local' signs out this phone only. */
    logouts: [],
    profileRequests: 0,
    /** The account's numbers for get_my_stats, as statsRow takes them; null: no such function. */
    stats: null,
    statsRequests: 0,
    /** get_my_uses' rows: { contribution_id, kind, name } for each ride an editor used. */
    uses: [],
    deleteAccountRequests: 0,
    /** The accounts delete_my_account deleted, in order. */
    deletedAccounts: [],
    /** Each delete_my_account's delete_uploads, as sent (true when left out). */
    deleteUploadsAsked: [],
    claims: [],
    /** begin_claim, verify, update_password, finish_claim and logout, in the order they came. */
    order: [],
    codes: new Map(),
    recoveries: 0,
    isConfirmEmailOn: false,
    emailChanges: 0,
    tokens: new Map(),
    saveRequests: 0,
    deleteRequests: 0,
    listRequests: 0,
    /** Set with `context.setOffline(true)`: Playwright does not stop requests a route answers. */
    isOffline: false,
    /** The Google account the person picks on Google's page, and each one's user, by sub. */
    google: { sub: 'google-maria', email: 'maria@example.com' },
    googleUsers: new Map(),
    isManualLinkingOn: true,
    googleTrips: [],
    ...consentState(),
    unknown: [],
    captchaTokens: [],
    next: {},
    held: null,
    release() {
      this.held?.();
      this.held = null;
    },
    /** The sign-up email's link, opened: the waiting email is the account's, and its code spent. */
    openEmailLink(email) {
      const found = [...this.users].find(([, user]) => user.pendingEmail === email);
      if (!found) return false;
      Object.assign(found[1], { email, pendingEmail: null, isAccount: true, isNew: true });
      this.codes.delete(email);
      return true;
    },
  };
  /** A new code for the email an anonymous user waits to have confirmed. */
  const sendEmailChange = (email) => {
    fake.emailChanges += 1;
    fake.codes.set(email, String(200000 + fake.emailChanges).slice(-6));
  };

  const tokenOf = (request) => {
    const auth = request.headers()['authorization'] ?? '';
    const match = /^Bearer fake-([0-9a-f-]{36})(\.account)?$/.exec(auth);
    return match ? { id: match[1], isAccount: match[2] !== undefined } : null;
  };
  const userOf = (request) => tokenOf(request)?.id ?? null;
  const accountByEmail = (email) =>
    [...fake.users].find(([, user]) => user.isAccount && user.email === email);
  const authError = (route, status, code, message) =>
    json(route, status, { code: status, error_code: code, msg: message });
  const redirect = (route, location) =>
    route.fulfill({ status: 302, headers: { location, 'access-control-allow-origin': '*' } });

  /** Google trips under way, by their state, and the codes they ended in, by value. */
  const googleFlows = new Map();
  const oauthCodes = new Map();
  /** Begins a trip to Google: what it is, from the page's request. */
  const tripOf = (url, kind, userId) => {
    fake.googleTrips.push(kind);
    return {
      kind,
      userId,
      redirectTo: url.searchParams.get('redirect_to'),
      challenge: url.searchParams.get('code_challenge'),
    };
  };
  /** Google's consent and Supabase's callback: the user the trip ends as, or the error code. */
  const googleOutcome = (flow) => {
    const { sub, email } = fake.google;
    const owner = fake.googleUsers.get(sub);
    if (flow.kind === 'link') {
      if (owner && owner !== flow.userId) return { error: 'identity_already_exists' };
      const taken = accountByEmail(email);
      if (taken && taken[0] !== flow.userId) return { error: 'email_exists' };
      // The same id, now an account: every upload already made stays its own.
      Object.assign(fake.users.get(flow.userId), { email, isAccount: true, isNew: true });
      fake.googleUsers.set(sub, flow.userId);
      return { userId: flow.userId };
    }
    let userId = owner ?? accountByEmail(email)?.[0];
    if (!userId) {
      userId = crypto.randomUUID();
      fake.users.set(userId, {
        email,
        password: null,
        isAccount: true,
        isNew: true,
        profile: null,
      });
    }
    fake.googleUsers.set(sub, userId);
    return { userId };
  };
  /** Where the trip ends: its redirect, with a one-time code or the error. */
  const answerFromGoogle = (flow) => {
    const back = new URL(flow.redirectTo);
    const isCancelled = fake.next.google === 'cancel';
    delete fake.next.google;
    const outcome = isCancelled ? { error: 'access_denied' } : googleOutcome(flow);
    if (outcome.error) {
      const answer = new URLSearchParams({
        error: isCancelled ? 'access_denied' : 'server_error',
        error_code: outcome.error,
        error_description: outcome.error.replaceAll('_', ' '),
      });
      back.search = answer.toString();
      back.hash = answer.toString();
      return back.href;
    }
    const code = crypto.randomUUID();
    oauthCodes.set(code, { userId: outcome.userId, challenge: flow.challenge });
    back.searchParams.set('code', code);
    return back.href;
  };

  await page.route(/^https:\/\/[^/]+\.supabase\.co\//, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    if (method === 'OPTIONS') {
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': '*',
        },
      });
    }

    if (fake.isOffline) return route.abort('internetdisconnected');

    if (url.pathname === '/auth/v1/signup' && method === 'POST') {
      fake.signIns += 1;
      const body = request.postDataJSON() ?? {};
      fake.captchaTokens.push(body.gotrue_meta_security?.captcha_token ?? null);
      const fault = fake.next.signIn;
      delete fake.next.signIn;
      if (fault === 'signupDisabled') {
        return json(route, 422, {
          code: 422,
          error_code: 'signup_disabled',
          msg: 'Signups not allowed for this instance',
        });
      }
      const id = crypto.randomUUID();
      fake.users.set(id, { email: null, password: null, isAccount: false, profile: null });
      return json(route, 200, session(id));
    }
    if (url.pathname === '/auth/v1/user/identities/authorize' && method === 'GET') {
      const id = userOf(request);
      if (!id || !fake.users.get(id)) return authError(route, 401, 'bad_jwt', 'no session');
      if (!fake.isManualLinkingOn) {
        return authError(route, 404, 'manual_linking_disabled', 'Manual linking is disabled');
      }
      const state = crypto.randomUUID();
      googleFlows.set(state, tripOf(url, 'link', id));
      return json(route, 200, { url: `${url.origin}/auth/v1/fake-google?state=${state}` });
    }
    if (url.pathname === '/auth/v1/authorize' && method === 'GET') {
      return redirect(route, answerFromGoogle(tripOf(url, 'sign-in', null)));
    }
    if (url.pathname === '/auth/v1/fake-google' && method === 'GET') {
      const state = url.searchParams.get('state');
      const flow = googleFlows.get(state);
      googleFlows.delete(state);
      if (!flow) return json(route, 400, { msg: 'no such trip' });
      return redirect(route, answerFromGoogle(flow));
    }
    if (url.pathname === '/auth/v1/user' && method === 'GET') {
      const user = userOf(request);
      if (!user) return json(route, 401, { msg: 'no session' });
      const pendingEmail = fake.users.get(user)?.pendingEmail;
      return json(route, 200, {
        ...session(user).user,
        ...(pendingEmail ? { new_email: pendingEmail } : {}),
      });
    }
    if (url.pathname === '/auth/v1/user' && method === 'PUT') {
      const id = userOf(request);
      const known = id && fake.users.get(id);
      if (!known) return authError(route, 401, 'bad_jwt', 'no session');
      const body = request.postDataJSON() ?? {};
      const fault = fake.next.updateUser;
      delete fake.next.updateUser;
      if (fault === 'hold') await new Promise((resolve) => (fake.held = resolve));
      if (fault === 'emailRateLimit' && typeof body.email === 'string') {
        return authError(route, 429, 'over_email_send_rate_limit', 'Email rate limit exceeded');
      }
      const taken = accountByEmail(body.email);
      if (fault === 'emailTaken' || (taken && taken[0] !== id)) {
        return authError(
          route,
          422,
          'email_exists',
          'A user with this email address has already been registered',
        );
      }
      if (typeof body.password === 'string' && body.password.length < 8) {
        return authError(route, 422, 'weak_password', 'Password should be at least 8 characters.');
      }
      if (!known.isAccount && typeof body.email === 'string' && fake.isConfirmEmailOn) {
        if (typeof body.password === 'string') known.password = body.password;
        known.pendingEmail = body.email;
        sendEmailChange(body.email);
        return json(route, 200, { ...session(id).user, new_email: body.email });
      }
      if (!known.isAccount && body.email === undefined) {
        return authError(route, 422, 'validation_failed', 'An anonymous user has no email yet');
      }
      if (known.isAccount && body.email === undefined && typeof body.password === 'string') {
        fake.order.push('update_password');
        if (body.password === known.password) {
          return authError(
            route,
            422,
            'same_password',
            'New password should be different from the old password.',
          );
        }
        known.password = body.password;
        return json(route, 200, session(id, { email: known.email, isAccount: true }).user);
      }
      // The same id, now an account: every upload already made stays its own.
      Object.assign(known, {
        email: body.email,
        password: body.password,
        isAccount: true,
        isNew: true,
      });
      return json(route, 200, session(id, { email: known.email, isAccount: true }).user);
    }
    if (url.pathname === '/auth/v1/token' && method === 'POST') {
      const grant = url.searchParams.get('grant_type');
      const body = request.postDataJSON() ?? {};
      if (grant === 'refresh_token') {
        const id = /^refresh-(.+)$/.exec(body.refresh_token ?? '')?.[1];
        const known = id && fake.users.get(id);
        if (!known)
          return authError(route, 400, 'refresh_token_not_found', 'Invalid Refresh Token');
        return json(route, 200, session(id, { email: known.email, isAccount: known.isAccount }));
      }
      if (grant === 'pkce') {
        const flow = oauthCodes.get(body.auth_code);
        oauthCodes.delete(body.auth_code);
        if (!flow) {
          return authError(route, 404, 'flow_state_not_found', 'invalid flow state');
        }
        const challenge = createHash('sha256')
          .update(body.code_verifier ?? '')
          .digest('base64url');
        if (challenge !== flow.challenge) {
          return authError(route, 403, 'bad_code_verifier', 'code verifier does not match');
        }
        const known = fake.users.get(flow.userId);
        return json(route, 200, session(flow.userId, { email: known.email, isAccount: true }));
      }
      if (grant === 'password') {
        fake.passwordSignIns += 1;
        fake.claims.push('password');
        fake.captchaTokens.push(body.gotrue_meta_security?.captcha_token ?? null);
        const fault = fake.next.passwordSignIn;
        delete fake.next.passwordSignIn;
        if (fault === 'offline') return route.abort('internetdisconnected');
        const found = accountByEmail(body.email);
        if (!found || found[1].password !== body.password) {
          return authError(route, 400, 'invalid_credentials', 'Invalid login credentials');
        }
        return json(route, 200, session(found[0], { email: found[1].email, isAccount: true }));
      }
    }
    if (url.pathname === '/auth/v1/recover' && method === 'POST') {
      fake.recoveries += 1;
      const body = request.postDataJSON() ?? {};
      fake.captchaTokens.push(body.gotrue_meta_security?.captcha_token ?? null);
      const fault = fake.next.recover;
      delete fake.next.recover;
      if (fault === 'rateLimit') {
        return authError(route, 429, 'over_email_send_rate_limit', 'Email rate limit exceeded');
      }
      if (accountByEmail(body.email)) {
        fake.codes.set(body.email, String(100000 + fake.recoveries).slice(-6));
      }
      return json(route, 200, {});
    }
    if (url.pathname === '/auth/v1/verify' && method === 'POST') {
      const body = request.postDataJSON() ?? {};
      fake.captchaTokens.push(body.gotrue_meta_security?.captcha_token ?? null);
      const fault = fake.next.verify;
      delete fake.next.verify;
      if (fault === 'hold') await new Promise((resolve) => (fake.held = resolve));
      if (body.type === 'email_change') {
        const waiting = [...fake.users].find(([, user]) => user.pendingEmail === body.email);
        if (fault === 'expired' || !waiting || fake.codes.get(body.email) !== body.token) {
          return authError(route, 403, 'otp_expired', 'Token has expired or is invalid');
        }
        fake.openEmailLink(body.email);
        fake.order.push('verify');
        return json(route, 200, session(waiting[0], { email: body.email, isAccount: true }));
      }
      const found = accountByEmail(body.email);
      if (fault === 'expired' || !found || fake.codes.get(body.email) !== body.token) {
        return authError(route, 403, 'otp_expired', 'Token has expired or is invalid');
      }
      if (body.type !== 'recovery') return authError(route, 400, 'validation_failed', 'bad type');
      fake.codes.delete(body.email);
      fake.claims.push('verify');
      fake.order.push('verify');
      return json(route, 200, session(found[0], { email: found[1].email, isAccount: true }));
    }
    if (url.pathname === '/auth/v1/resend' && method === 'POST') {
      const body = request.postDataJSON() ?? {};
      fake.captchaTokens.push(body.gotrue_meta_security?.captcha_token ?? null);
      return json(route, 200, {});
    }
    if (url.pathname === '/auth/v1/logout' && method === 'POST') {
      const fault = fake.next.logout;
      delete fake.next.logout;
      if (fault === 'hold') await new Promise((resolve) => (fake.held = resolve));
      fake.logouts.push(url.searchParams.get('scope'));
      fake.order.push('logout');
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }
    if (url.pathname === '/rest/v1/rpc/delete_my_account' && method === 'POST') {
      fake.deleteAccountRequests += 1;
      const fault = fake.next.deleteAccount;
      delete fake.next.deleteAccount;
      if (fault === 'offline') return route.abort('internetdisconnected');
      if (fault === 'hold') await new Promise((resolve) => (fake.held = resolve));
      const user = userOf(request);
      // As the migration does: a user already gone (an earlier call deleted it, its answer lost)
      // is answered as deleted.
      if (user && fake.deletedAccounts.includes(user)) return json(route, 200, null);
      if (fault === 'ownsMapRows') {
        return json(route, 400, {
          code: 'P0001',
          message:
            'owns_map_rows: this account still owns rows of the map; the owner moves them first',
          details: null,
          hint: null,
        });
      }
      if (fault === 'notAnAccount') {
        return json(route, 403, {
          code: '42501',
          message: 'not_an_account',
          details: null,
          hint: null,
        });
      }
      // As the migration does: an anonymous user or an editor is refused, 42501.
      const known = fake.users.get(user ?? '');
      if (!known?.isAccount || known.isEditor) {
        return json(route, 403, {
          code: '42501',
          message: 'not_deletable',
          details: null,
          hint: null,
        });
      }
      // As the migration does: delete_uploads defaults to true; false keeps them, unlinked.
      const deleteUploads = request.postDataJSON()?.delete_uploads ?? true;
      fake.deleteUploadsAsked.push(deleteUploads);
      for (const [id, row] of fake.rows) {
        if (row.by !== user) continue;
        if (deleteUploads) fake.rows.delete(id);
        else row.by = null;
      }
      fake.users.delete(user);
      fake.deletedAccounts.push(user);
      if (fault === 'lostAnswer') return route.abort('internetdisconnected');
      return json(route, 200, null);
    }
    if (url.pathname === '/rest/v1/rpc/get_profile' && method === 'POST') {
      const known = fake.users.get(userOf(request) ?? '');
      if (!known?.isAccount) return json(route, 200, []);
      return json(route, 200, [
        { name: known.profile?.name ?? null, phone: known.profile?.phone ?? null },
      ]);
    }
    if (url.pathname === '/rest/v1/rpc/get_my_stats' && method === 'POST') {
      fake.statsRequests += 1;
      if (fake.next.stats === 'offline') {
        delete fake.next.stats;
        return route.abort('internetdisconnected');
      }
      if (fake.stats === null) {
        return json(route, 404, {
          code: 'PGRST202',
          message: 'Could not find the function public.get_my_stats without parameters',
          details: null,
          hint: null,
        });
      }
      return json(route, 200, [statsRow(fake.stats)]);
    }
    if (url.pathname === '/rest/v1/rpc/get_my_uses' && method === 'POST') {
      return json(route, 200, fake.uses);
    }
    if (url.pathname === '/rest/v1/rpc/set_profile' && method === 'POST') {
      fake.profileRequests += 1;
      const token = tokenOf(request);
      // As migration 01 does: the user must be an account in the database, whatever the token says.
      if (!token || !fake.users.get(token.id)?.isAccount) {
        return json(route, 403, {
          code: '42501',
          message: 'not_an_account',
          details: null,
          hint: null,
        });
      }
      if (fake.next.profile === 'offline') {
        delete fake.next.profile;
        return route.abort('internetdisconnected');
      }
      // As contributor_consent leaves set_profile: a number left out, null or blank stores none.
      const { name, phone: given } = request.postDataJSON();
      const phone = given?.trim() || null;
      if ((phone && !/^\+639[0-9]{9}$/.test(phone)) || name.length < 1 || name.length > 80) {
        return json(route, 400, {
          code: '23514',
          message: 'bad_profile',
          details: null,
          hint: null,
        });
      }
      const known = fake.users.get(token.id);
      if (known) known.profile = { name, phone };
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }

    const aboutConsent = consentAnswer(fake, request, userOf(request));
    if (aboutConsent?.isOffline) return route.abort('internetdisconnected');
    if (aboutConsent) return json(route, aboutConsent.status, aboutConsent.body);

    if (url.pathname === '/rest/v1/rpc/begin_claim' && method === 'POST') {
      fake.claims.push('begin_claim');
      fake.order.push('begin_claim');
      const token = tokenOf(request);
      const claimError = (code, message) =>
        json(route, 403, { code, message, details: null, hint: null });
      const fault = fake.next.beginClaim;
      delete fake.next.beginClaim;
      if (fault === 'notAnonymous') return claimError('42501', 'not_anonymous');
      if (!token || !fake.users.get(token.id)) return claimError('42501', 'not_signed_in');
      if (fake.users.get(token.id).isAccount) return claimError('42501', 'not_anonymous');
      for (const [value, made] of fake.tokens) {
        if (made.anonymousId === token.id && !made.usedBy) fake.tokens.delete(value);
      }
      const value = crypto.randomUUID();
      fake.tokens.set(value, { anonymousId: token.id, usedBy: null });
      return json(route, 200, value);
    }
    if (url.pathname === '/rest/v1/rpc/finish_claim' && method === 'POST') {
      fake.claims.push('finish_claim');
      fake.order.push('finish_claim');
      const caller = tokenOf(request);
      const claimError = (status, code, message) =>
        json(route, status, { code, message, details: null, hint: null });
      const fault = fake.next.finishClaim;
      delete fake.next.finishClaim;
      if (fault === 'offline') return route.abort('internetdisconnected');
      if (!caller || !fake.users.get(caller.id)) return claimError(403, '42501', 'not_signed_in');
      if (!fake.users.get(caller.id).isAccount) return claimError(403, '42501', 'not_an_account');
      if (fault === 'forgotten') {
        for (const [value, made] of fake.tokens) if (made.usedBy) fake.tokens.delete(value);
      }
      const made = fake.tokens.get(request.postDataJSON().token);
      if (!made) return claimError(400, 'P0001', 'bad_token');
      if (made.usedBy) {
        return made.usedBy === caller.id
          ? json(route, 200, 0)
          : claimError(400, 'P0001', 'bad_token');
      }
      if (fault === 'expired') return claimError(400, 'P0001', 'token_expired');
      if (made.anonymousId === caller.id || fake.users.get(made.anonymousId)?.isAccount) {
        return claimError(400, 'P0001', 'bad_token');
      }
      let moved = 0;
      for (const row of fake.rows.values()) {
        if (row.by === made.anonymousId) {
          row.by = caller.id;
          moved += 1;
        }
      }
      made.usedBy = caller.id;
      if (fault === 'lostAnswer') return route.abort('connectionreset');
      return json(route, 200, moved);
    }

    if (url.pathname === '/rest/v1/rpc/save_contribution' && method === 'POST') {
      fake.saveRequests += 1;
      const user = userOf(request);
      if (!user) return json(route, 401, { code: '42501', message: 'not_signed_in' });
      if (hasWithdrawn(fake, user)) {
        const message = 'consent_withdrawn: this account withdrew its consent and sends no rides';
        return json(route, 400, { code: 'P0001', message, details: null, hint: null });
      }
      const fault = fake.next.save;
      delete fake.next.save;
      if (fault === 'offline') return route.abort('internetdisconnected');
      if (fault === 'hold') await new Promise((resolve) => (fake.held = resolve));
      if (fault === 'bad_points' || fault === 'day_cap') {
        const message =
          fault === 'day_cap'
            ? 'day_cap: 20 contributions in 24 hours'
            : 'bad_points: point 2 is faster than 150 km/h';
        return json(route, 400, { code: 'P0001', message, details: null, hint: null });
      }
      const recording = request.postDataJSON().recording;
      // The contribution table's vehicle check (contribution_fare): anything else is refused.
      if (recording.vehicle !== null && !DATABASE_VEHICLES.includes(recording.vehicle)) {
        return json(route, 400, {
          code: '23514',
          message:
            'new row for relation "contribution" violates check constraint "contribution_vehicle_check"',
          details: null,
          hint: null,
        });
      }
      const existing = fake.rows.get(recording.id);
      if (existing && existing.by !== user) {
        return json(route, 400, { code: 'P0001', message: 'id_taken', details: null, hint: null });
      }
      if (!existing) fake.rows.set(recording.id, { by: user, recording });
      if (fault === 'lostAnswer') return route.abort('connectionreset');
      return json(route, 200, existing ? 'already saved' : 'saved');
    }

    if (url.pathname === '/rest/v1/contribution' && method === 'GET') {
      // The faults are for History's list; the phone's check of its own ids is not it.
      const isList = url.searchParams.get('select')?.includes('started_at');
      if (isList) fake.listRequests += 1;
      const fault = isList ? fake.next.list : undefined;
      // An outage lasts until the suite clears it: a page may ask twice (a remount) before it ends.
      if (isList && fault !== 'offline') delete fake.next.list;
      if (fault === 'offline') return route.abort('internetdisconnected');
      if (fault === 'hold') await new Promise((resolve) => (fake.held = resolve));
      // Row security: a contributor reads only its own, from whichever phone sent them; an editor
      // (a user with `isEditor`) reads everyone's. The page's own `contributor_id` filter narrows.
      const user = userOf(request);
      const isEditor = fake.users.get(user ?? '')?.isEditor === true;
      const columns = (url.searchParams.get('select') ?? 'id').split(',').map((c) => c.trim());
      const wanted = /^eq\.(.+)$/.exec(url.searchParams.get('contributor_id') ?? '')?.[1];
      // The phone's check names the ids it asks about.
      const ids = /^in\.\((.*)\)$/.exec(url.searchParams.get('id') ?? '')?.[1].split(',');
      const own = [...fake.rows]
        .filter(([, row]) => (isEditor || row.by === user) && (!wanted || row.by === wanted))
        .filter(([id]) => !ids || ids.includes(id))
        .map(([id, row]) => ({ id, contributor_id: row.by, ...row.recording }))
        .sort((a, b) => (b.started_at ?? '').localeCompare(a.started_at ?? ''))
        .map((recording) => Object.fromEntries(columns.map((c) => [c, recording[c] ?? null])));
      return json(route, 200, own);
    }
    if (url.pathname === '/rest/v1/contribution' && method === 'DELETE') {
      fake.deleteRequests += 1;
      const user = userOf(request);
      const fault = fake.next.remove;
      delete fake.next.remove;
      if (fault === 'removeOffline') return route.abort('internetdisconnected');
      const id = /^eq\.(.+)$/.exec(url.searchParams.get('id') ?? '')?.[1];
      const wanted = /^eq\.(.+)$/.exec(url.searchParams.get('contributor_id') ?? '')?.[1];
      // Row security: a phone deletes only its own; an editor's session can delete anyone's, so
      // what keeps it to its own is the page's `contributor_id` filter. Others' are silently not there.
      const isEditor = fake.users.get(user ?? '')?.isEditor === true;
      const row = id ? fake.rows.get(id) : undefined;
      if (row && (isEditor || row.by === user) && (!wanted || row.by === wanted)) {
        fake.rows.delete(id);
      }
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }

    fake.unknown.push(`${method} ${url.pathname}`);
    return json(route, 501, { message: 'not in the stand-in' });
  });
  return fake;
}
