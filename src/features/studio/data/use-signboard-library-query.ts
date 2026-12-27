import { useQuery } from '@tanstack/react-query';

import { signboardLibraryKeys } from './signboard-library-keys';
import { fetchSignboardLibrary } from './signboard-library-read';

/**
 * The signboard library. Read by an editor only: row security answers anyone else with no rows,
 * which would read as an empty library.
 */
export function useSignboardLibraryQuery(isEditor = true) {
  return useQuery({
    queryKey: signboardLibraryKeys.all,
    queryFn: fetchSignboardLibrary,
    enabled: isEditor,
  });
}
