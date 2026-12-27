import { TextField } from '@/design-system/primitives/text-field';

import type { DraftedRoute } from './drafted-route';

interface DraftedRouteFieldsProps {
  route: DraftedRoute;
}

/** What another editor's draft says of its route, in the form's own fields, none of which can be changed. */
export function DraftedRouteFields({ route }: DraftedRouteFieldsProps) {
  return (
    <div className="flex flex-col gap-4">
      {!route.isLoop && (
        <>
          <TextField disabled label="Origin" value={route.origin ?? 'Not known'} />
          <TextField disabled label="Destination" value={route.destination ?? 'Not known'} />
        </>
      )}
      <TextField disabled label="Via (if applicable)" value={route.via ?? 'None'} />
      <TextField disabled label="Vehicle" value={route.vehicle} />
    </div>
  );
}
