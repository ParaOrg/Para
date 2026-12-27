interface Shortcut {
  does: string;
  keys: readonly string[];
}

/** The drawing's keys, as use-draw-keys.ts and the map's points answer them. */
const SHORTCUTS: readonly Shortcut[] = [
  { does: 'Undo', keys: ['Ctrl', 'Z'] },
  { does: 'Redo', keys: ['Ctrl', 'Shift', 'Z'] },
  { does: 'Done', keys: ['Ctrl', 'Enter'] },
  { does: 'Move', keys: ['V'] },
  { does: 'Snap', keys: ['S'] },
  { does: 'Draw', keys: ['D'] },
  { does: 'Switch between Snap and Draw', keys: ['F'] },
  { does: 'Select more points', keys: ['Shift', 'Click'] },
  { does: 'Deselect points', keys: ['Esc'] },
  { does: 'Delete selected points', keys: ['Delete'] },
];

/** The studio's keyboard shortcuts, opened from Settings' Help (Figma 82:1777). */
export function KeyboardShortcuts() {
  return (
    <div className="flex flex-col gap-3">
      <dl className="flex flex-col gap-1">
        {SHORTCUTS.map(({ does, keys }) => (
          <div key={does} className="flex items-center gap-2 py-0.5">
            <dt className="flex-1 text-sm/5 font-medium text-para-text-primary">{does}</dt>
            <dd className="flex gap-1">
              {keys.map((key) => (
                <kbd
                  key={key}
                  className="rounded-md bg-para-surface-sunken px-2 py-1 font-sn-pro text-xs/4 font-medium text-para-text-secondary"
                >
                  {key}
                </kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm/5 text-para-text-secondary">
        They work while you draw. On a Mac, use Command in place of Ctrl.
      </p>
    </div>
  );
}
