import type { QueryClient } from '@tanstack/react-query';

import { storedAccount, type Account } from './account';
import { accountKeys } from './account-keys';

/**
 * The account the page shows, whose the screens and their answers are. Until Supabase answers, the
 * session the phone stored stands in (useAccountQuery).
 */
export function accountShown(queryClient: QueryClient): Account | null {
  return queryClient.getQueryData<Account | null>(accountKeys.session()) ?? storedAccount();
}
