import type { DirectionRow } from '@/features/routes/model/routes';

import { DraftSignboards } from './draft-signboards';
import { useSignboardLibraryQuery } from '../data/use-signboard-library-query';

/**
 * Edit Route's signboards, where the database has no library yet. With one, boards are switched on
 * the route's card, and a picture is added to the library first: none is uploaded to one way here.
 */
export function EditRouteSignboards({ direction }: { direction: DirectionRow }) {
  const library = useSignboardLibraryQuery();
  if (library.data?.isInPlace !== false) return null;
  return <DraftSignboards direction={direction} />;
}
