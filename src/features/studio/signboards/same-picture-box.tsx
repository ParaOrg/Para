import { Button } from '@/design-system/primitives/button';

import { routeCount } from './signboard-routes';
import type { Signboard } from '../data/signboard-library-read';

interface SamePictureBoxProps {
  /** The signboard the picture is already kept as. */
  signboard: Signboard;
  routes: number;
  problem: string | null;
  isSaving: boolean;
  onUse: () => void;
  onChooseAnother: () => void;
}

/** What the box says of the signboard that is there: in use, unused, or taken out. */
function words({ name, isTakenOut }: Signboard, routes: number): string {
  if (isTakenOut)
    return `It’s “${name}”, which was taken out. Use that one, and it’s back in the library.`;
  const shown = routes > 0 ? `, shown on ${routeCount(routes)}` : '';
  return `It’s “${name}”${shown}. Use that one, so the same picture isn’t kept twice.`;
}

/** A picture added that the library already keeps (Figma 5488:11801): that one is offered instead. */
export function SamePictureBox({
  signboard,
  routes,
  problem,
  isSaving,
  onUse,
  onChooseAnother,
}: SamePictureBoxProps) {
  return (
    <div className="flex w-full flex-col gap-3 rounded-xl bg-para-status-warning p-4">
      <div role="status" className="flex flex-col gap-1">
        <p className="text-sm/5 font-semibold text-text-primary">
          This picture is already in the library
        </p>
        <p className="text-sm/5 text-text-secondary">{words(signboard, routes)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          size="small"
          label={`Use ${signboard.name}`}
          aria-disabled={isSaving}
          onClick={isSaving ? undefined : onUse}
        />
        <Button variant="secondary" size="small" label="Choose another" onClick={onChooseAnother} />
      </div>
      {problem && (
        <p role="alert" className="text-sm/5 text-content-error">
          {problem}
        </p>
      )}
    </div>
  );
}
