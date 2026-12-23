import { retryingImport } from '@/shared/utils/retrying-import';

/**
 * The check of which uploads Para still has, a chunk of its own so the page's opening does not
 * carry it: it waits on the database client, itself fetched later.
 */
export const loadCheckUploads = retryingImport(() => import('./check-uploads'));
