import * as z from 'zod/mini';

const envSchema = z.object({
  VITE_SUPABASE_URL: z.optional(z.url()),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.optional(z.string().check(z.minLength(1))),
  VITE_TURNSTILE_SITE_KEY: z.optional(z.string().check(z.minLength(1))),
  VITE_CONTRIBUTIONS: z.optional(z.enum(['0', '1'])),
  VITE_EMULATOR_RIDE: z.optional(z.enum(['0', '1'])),
  VITE_GOOGLE_SIGN_IN: z.optional(z.enum(['0', '1'])),
});

const env = envSchema.safeParse(import.meta.env);

/**
 * The project's address and publishable key, or null: recordings then stay on
 * the phone. Null too unless the build turns uploads on (VITE_CONTRIBUTIONS=1),
 * which waits for the owner to apply the contributions migration and turn on
 * anonymous sign-ins; until then no build asks the project for anything.
 */
export const contributeConfig: { url: string; key: string } | null =
  env.success &&
  env.data.VITE_CONTRIBUTIONS === '1' &&
  env.data.VITE_SUPABASE_URL &&
  env.data.VITE_SUPABASE_PUBLISHABLE_KEY
    ? { url: env.data.VITE_SUPABASE_URL, key: env.data.VITE_SUPABASE_PUBLISHABLE_KEY }
    : null;

/** The Turnstile widget's public site key; without one, the first upload signs in with no bot check. */
export const turnstileSiteKey: string | null =
  (env.success && env.data.VITE_TURNSTILE_SITE_KEY) || null;

/**
 * Whether this is the CI emulator ride's build (`VITE_EMULATOR_RIDE=1`, contributor-app.yml), whose
 * driver holds the ride's notification itself.
 */
export const isEmulatorRide: boolean = env.success && env.data.VITE_EMULATOR_RIDE === '1';

/**
 * Whether the contributor page offers Continue with Google (`VITE_GOOGLE_SIGN_IN=1`), once Google is
 * set up in Supabase (.scratch/google-sign-in). Off unless set. Read here, not in shared/config:
 * this file is in the page's own chunk, and a shared module it imported would be pulled in with it.
 */
export const isGoogleSignInOn: boolean = env.success && env.data.VITE_GOOGLE_SIGN_IN === '1';
