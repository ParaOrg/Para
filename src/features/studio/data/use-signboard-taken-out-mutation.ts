import { useMutation, useQueryClient } from '@tanstack/react-query';

import { signboardLibraryKeys } from './signboard-library-keys';
import { setSignboardTakenOut } from './signboard-library-write';

interface TakenOutChange {
  id: string;
  isTakenOut: boolean;
}

/** Takes a signboard out of the library, or puts it back; the library is read again either way. */
export function useSignboardTakenOutMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isTakenOut }: TakenOutChange) => setSignboardTakenOut(id, isTakenOut),
    onSettled: () => client.invalidateQueries({ queryKey: signboardLibraryKeys.all }),
  });
}
