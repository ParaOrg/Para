import { getSupabase } from './supabase';

/**
 * Signs the account out of the studio on this device only: the contributor
 * page keeps its own session under its own storage key, and other devices
 * keep theirs.
 */
export async function signOutOfStudio(): Promise<void> {
  const { error } = (await getSupabase()?.auth.signOut({ scope: 'local' })) ?? { error: null };
  if (error) console.warn(`Signing out of the studio failed: ${error.message}`);
}

/** Ends every session of the signed-in account, on every device. False when it could not. */
export async function signOutEverywhere(): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  const { error } = await supabase.auth.signOut({ scope: 'global' });
  if (error) console.warn('Could not sign out everywhere:', error.message);
  return !error;
}
