import { useMutation, useQueryClient } from '@tanstack/react-query';

import { signboardLibraryKeys } from './signboard-library-keys';
import { saveSignboard } from './signboard-library-write';

/**
 * Saves a signboard (saveSignboard). The library is read again either way: a refusal may mean
 * another editor has just added the same picture.
 */
export function useSaveSignboardMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveSignboard,
    onSettled: () => client.invalidateQueries({ queryKey: signboardLibraryKeys.all }),
  });
}
