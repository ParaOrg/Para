export const accountKeys = {
  all: ['account'] as const,
  session: () => [...accountKeys.all, 'session'] as const,
  profile: () => [...accountKeys.all, 'profile'] as const,
  uploads: () => [...accountKeys.all, 'uploads'] as const,
  /** The phone's checks of which uploads are gone from Para, and one account's. */
  uploadsChecks: () => [...accountKeys.all, 'uploads-check'] as const,
  uploadsCheck: (accountId: string | null) => [...accountKeys.uploadsChecks(), accountId] as const,
  stats: () => [...accountKeys.all, 'stats'] as const,
  uses: () => [...accountKeys.all, 'uses'] as const,
  /** What the account agreed to; its own id in the key, so one's is never read as another's. */
  consent: (accountId: string | null) => [...accountKeys.all, 'consent', accountId] as const,
  /** Withdrawing, and deleting the rides sent: Your agreement stays up while one is on its way. */
  withdrawal: () => [...accountKeys.all, 'withdrawal'] as const,
  /** Delete account's mutation: Account keeps its screen up while one is on its way. */
  deleteAccount: () => [...accountKeys.all, 'delete-account'] as const,
};
