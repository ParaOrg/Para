import { Button } from '@/design-system/primitives/button';

import { ADD_WAY_CHOICES, type AddWay } from './add-way';

interface UndrawnWayProps {
  /** Adds this way, drawn by hand or from a line picked; absent where the route is only read. */
  onAdd?: (how: AddWay) => void;
}

/** A direction's tab with no line yet (Figma 50:643): so it says, with the ways to add it. */
export function UndrawnWay({ onAdd }: UndrawnWayProps) {
  return (
    <div className="flex w-full flex-col gap-2">
      <p className="pb-1 text-sm/5 text-para-text-secondary">This way isn’t drawn yet.</p>
      {onAdd &&
        ADD_WAY_CHOICES.map(({ id, label }) => (
          <Button
            key={id}
            variant={id === 'draw' ? 'secondary' : 'plain'}
            label={label}
            onClick={() => onAdd(id)}
          />
        ))}
    </div>
  );
}
