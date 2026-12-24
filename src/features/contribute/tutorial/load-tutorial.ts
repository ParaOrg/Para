import { retryingImport } from '@/shared/utils/retrying-import';

/** The tutorial's code, fetched as it is first opened. */
export const loadTutorial = retryingImport(() => import('./tutorial'));
