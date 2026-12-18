import { contributeClient, type ContributeClient } from './contribute-client';
import { isGoogleSignInOn } from './env';
import { UploadError } from './upload-problem';

/**
 * Finishes a sign-in back from Google before the caller reads the session it replaces. Loaded on
 * its own: this file is in the page's core chunk, which takes in whatever it imports outright.
 */
async function afterGoogleReturn(client: ContributeClient): Promise<void> {
  try {
    const { finishGoogleReturn } = await import('./google-return');
    await finishGoogleReturn(client);
  } catch (error) {
    // Its code did not load (no signal): the answer stays kept, for the next caller to finish.
    console.warn('The Google sign-in code did not load.', error);
  }
}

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
  if (isGoogleSignInOn) await afterGoogleReturn(ready);
  return ready;
}
