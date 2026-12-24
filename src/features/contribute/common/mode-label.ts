import type { Mode } from '@/features/routes/model/ride-recording';

/**
 * The mode as the contributor reads it. On its own, apart from the recorder's rules: the
 * recording screen says it, and would otherwise bring those rules, and the routes' code under
 * them, into a chunk of their own that the page opens with.
 */
export const MODE_LABEL = { walk: 'Lakad', ride: 'Sakay' } satisfies Record<Mode, string>;
