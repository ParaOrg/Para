import { Fragment } from 'react';

import { SearchKeycap } from '@/features/routes/search/search-keycap';

import { ToolCard } from './tool-card';
import { commandKeys, isMacKeyboard } from '../drawing/toolbar-text';

/** The drawing's keys (useDrawKeys), in the order they are most used. */
const shortcuts = (isMac: boolean) => [
  { what: 'Undo', keys: commandKeys(['Z'], isMac) },
  { what: 'Redo', keys: commandKeys(['Shift', 'Z'], isMac) },
  { what: 'Done', keys: commandKeys(['Enter'], isMac) },
  { what: 'Move', keys: ['V'] },
  { what: 'Snap', keys: ['S'] },
  { what: 'Draw', keys: ['D'] },
  { what: 'Switch between Snap and Draw', keys: ['F'] },
  { what: 'Select more points', keys: ['Shift', 'Click'] },
  { what: 'Deselect points', keys: ['Esc'] },
  { what: 'Delete selected points', keys: ['Delete'] },
];

interface KeyboardShortcutsCardProps {
  onClose: () => void;
}

/** The map's Help (Figma 82:1777): the keys that work while a line or an outline is drawn. */
export function KeyboardShortcutsCard({ onClose }: KeyboardShortcutsCardProps) {
  return (
    <ToolCard title="Keyboard shortcuts" testId="shortcuts" onClose={onClose}>
      <dl className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 text-sm/5">
        {shortcuts(isMacKeyboard()).map(({ what, keys }) => (
          <Fragment key={what}>
            <dt className="font-medium">{what}</dt>
            <dd className="flex justify-end gap-1">
              <span className="sr-only">{keys.join(' ')}</span>
              {keys.map((key) => (
                <SearchKeycap key={key} label={key} />
              ))}
            </dd>
          </Fragment>
        ))}
      </dl>
      <p className="text-sm/5 text-para-text-secondary">They work while you draw.</p>
    </ToolCard>
  );
}
