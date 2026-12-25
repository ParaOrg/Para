import type { ComponentProps } from 'react';

import { RouteSignboardsSection } from './route-signboards-section';
import { signboardUrl } from '../data/signboards';
import { RefusedSwitch } from '../signboards/refused-switch';
import { RouteSignboards } from '../signboards/route-signboards';

interface DetailSignboardsProps extends Omit<ComponentProps<typeof RouteSignboards>, 'fallback'> {
  /** An editor who may change the route: the boards are switches (RouteSignboards), else a picture each. */
  isEditable: boolean;
}

/** The route line detail's Signboard, to change or only to read. */
export function DetailSignboards({ isEditable, ...boards }: DetailSignboardsProps) {
  const pictures = (
    <RouteSignboardsSection signboards={(boards.direction.signboards ?? []).map(signboardUrl)} />
  );
  if (isEditable) return <RouteSignboards {...boards} fallback={pictures} />;
  return (
    <>
      {pictures}
      <RefusedSwitch refusal={boards.library.refusal} directionId={boards.direction.id} />
    </>
  );
}
