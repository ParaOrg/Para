import { useId, useRef, useState } from 'react';

import { VICE_VERSA, wayWord } from '@/features/routes/model/departures';
import type { Direction } from '@/features/routes/model/routes';
import { cn } from '@/shared/utils/cn';

import { pickSvgs } from './signboard-files';
import { SignboardItem } from './signboard-item';
import { useSignboardDrop } from './use-signboard-drop';
import * as live from '../data/signboards';

/** What the editor does with the bucket and the row; the live ones unless a story passes its own. */
export type SignboardCalls = Pick<
  typeof live,
  'addSignboard' | 'removeSignboard' | 'moveSignboardEarlier' | 'signboardUrl'
>;

/**
 * The editor's Signboard for one direction, uploaded as SVG. Under the trip card's facts, for the
 * direction on show — SWITCH brings up the other way's. Its look is the studio's own; there is no
 * Figma design for it. Each board as the public card shows it, 40 tall at its own width, with ‹ to
 * move it earlier and ✕ to take it off; "Add SVG" sends one or more, each cleaned first.
 * `onChanged` reloads the directions, so the card above shows the new list.
 */
export function SignboardEditor({
  direction,
  onChanged,
  calls = live,
}: {
  direction: Direction;
  onChanged: () => void;
  calls?: SignboardCalls;
}) {
  const { addSignboard, removeSignboard, moveSignboardEarlier, signboardUrl } = calls;
  const [names, setNames] = useState<readonly string[]>(direction.signboards ?? []);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const heading = useId();
  const word = wayWord([direction]); // A loop's or a train's word, else the glossary's for the way.
  const way = word !== VICE_VERSA ? word : direction.reversed ? 'Pabalik' : 'Papunta';

  // Another direction, or the list read again: the boards as they stand, set
  // during render against the ones last shown.
  const listed = (direction.signboards ?? []).join('\n');
  const [shown, setShown] = useState({ directionId: direction.id, listed });
  if (shown.directionId !== direction.id || shown.listed !== listed) {
    setShown({ directionId: direction.id, listed });
    setNames(listed ? listed.split('\n') : []);
    // A problem stays until the next change or another direction: the list
    // read again after an earlier change can land after it, and would take
    // it away unread. save-test catches this race on slower CI runners.
    if (shown.directionId !== direction.id) setProblem(null);
  }

  // `step` takes a list already written, before the change is done: what a
  // later refusal must not take back (addSignboards).
  const run = async (
    change: (now: readonly string[], step: (list: string[]) => void) => Promise<string[]>,
  ) => {
    setBusy(true);
    setProblem(null);
    let changed = false;
    const step = (list: string[]) => {
      setNames(list);
      changed = true;
    };
    try {
      step(await change(names, step));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    } finally {
      if (changed) onChanged();
      setBusy(false);
    }
  };

  // A drop skips the input's `accept`, so the button's picks and the drop's go through one filter.
  const add = (files: File[]) => {
    const { svgs, notice } = pickSvgs(files);
    if (!svgs.length) return setProblem(notice);
    void run((now, step) => {
      setProblem(notice);
      return live.addSignboards(direction.id, now, svgs, step, addSignboard);
    });
  };
  const { isDragging, dropProps } = useSignboardDrop(add, busy);

  return (
    <section
      data-testid="signboard-editor"
      aria-labelledby={heading}
      aria-busy={busy}
      {...dropProps}
      className={cn(
        'flex w-full flex-col gap-2 rounded-lg px-3 pb-4 font-sn-pro',
        isDragging &&
          'bg-brand-surface-pale outline-2 -outline-offset-2 outline-brand-surface outline-dashed',
      )}
    >
      <h3 id={heading} className="text-sm/5 font-medium text-content-tertiary">
        Signboard · {way}
        {isDragging && ' · Drop SVG to add'}
      </h3>
      {names.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {names.map((n, i) => (
            <SignboardItem
              key={n}
              src={signboardUrl(n)}
              position={i + 1}
              isBusy={busy}
              onMoveEarlier={
                i > 0
                  ? () => void run((now) => moveSignboardEarlier(direction.id, now, n))
                  : undefined
              }
              onRemove={() => void run((now) => removeSignboard(direction.id, now, n))}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-content-quaternary">No signboard yet for this way.</p>
      )}
      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="rounded-lg px-3 py-2 text-sm text-content-primary ring-1 ring-border-primary hover:bg-surface-secondary disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Add SVG'}
        </button>
        <span className="text-xs text-content-quaternary">
          Drag SVGs here or add them. Up to 100 kB each; outline the text before exporting.
        </span>
      </div>
      <input
        ref={input}
        data-testid="signboard-file"
        type="file"
        accept=".svg,image/svg+xml"
        multiple
        hidden
        onChange={(e) => {
          const picked = [...(e.currentTarget.files ?? [])];
          e.currentTarget.value = '';
          if (picked.length) add(picked);
        }}
      />
      {problem && (
        <p role="alert" className="text-sm text-content-error">
          {problem}
        </p>
      )}
    </section>
  );
}
