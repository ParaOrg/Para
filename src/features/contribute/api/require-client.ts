import { isGoogleSignInOn } from '@/shared/config/env';

import { contributeClient, type ContributeClient } from './contribute-client';
import { finishGoogleReturn } from './google-return';
import { UploadError } from './upload-problem';

/**
 * The page's client, or the UploadError that says why there is none: no database, or its code did
 * not load. A sign-in back from Google finishes first, so no caller reads the session it replaces.
 */
export async function requireClient(): Promise<ContributeClient> {
  const client = contributeClient();
  if (!client) throw new UploadError('unavailable', 'This page has no database to upload to.');
  let ready: ContributeClient;
  try {
    ready = await client;
  } catch (error) {
    // The client's own code did not load: no signal, most likely.
    throw new UploadError('offline', `The upload code did not load: ${String(error)}`);
  }
  if (isGoogleSignInOn) await finishGoogleReturn(ready);
  return ready;
}
