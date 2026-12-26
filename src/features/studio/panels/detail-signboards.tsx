import type { ComponentProps } from 'react';

import { RouteSignboardsSection } from './route-signboards-section';
import { signboardUrl } from '../data/signboards';
import { RefusedSwitch } from '../signboards/refused-switch';
import { RouteSignboards } from '../signboards/route-signboards';

interface DetailSignboardsProps extends Omit<ComponentProps<typeof RouteSignboards>, 'fallback'> {
  /**
   * An editor's: the boards are switches (RouteSignboards), off limits while another editor holds
   * the route. Else a picture each, as while it is not known who holds it: that is said over the
   * buttons.
   */
  canEdit: boolean;
}

/** The route panel's signboards, to change or only to read. */
export function DetailSignboards({ canEdit, ...boards }: DetailSignboardsProps) {
  const pictures = (
    <RouteSignboardsSection signboards={(boards.direction.signboards ?? []).map(signboardUrl)} />
  );
  if (canEdit) return <RouteSignboards {...boards} fallback={pictures} />;
  return (
    <>
      {pictures}
      <RefusedSwitch refusal={boards.library.refusal} directionId={boards.direction.id} />
    </>
  );
}
