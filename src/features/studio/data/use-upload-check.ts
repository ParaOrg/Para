import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { hear } from './unavailable-recordings';
import { isUploadAvailable } from './upload-available';

/** Offline, a change is refused at once: by default it waits for the signal, saying nothing. */
export const FAILS_OFFLINE = 'always';

/** Asks whether an upload may still be drawn from: each time, so no earlier yes is ever taken. */
export function useUploadCheck(): (id: string) => Promise<boolean> {
  const client = useQueryClient();
  return useCallback((id) => hear(client, (tell) => isUploadAvailable(id, tell)), [client]);
}

/** The same at a press, which waits for its answer. */
export function useUploadCheckMutation() {
  return useMutation({ mutationFn: useUploadCheck(), networkMode: FAILS_OFFLINE });
}
