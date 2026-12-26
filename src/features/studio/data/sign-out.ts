import { getSupabase } from './supabase';

/** Ends every session of the signed-in account, on every device. False when it could not. */
export async function signOutEverywhere(): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  const { error } = await supabase.auth.signOut({ scope: 'global' });
  if (error) console.warn('Could not sign out everywhere:', error.message);
  return !error;
}
