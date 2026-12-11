import type { ReleaseNotes } from './whats-new-schema';

interface ReleaseNotesListProps {
  notes: ReleaseNotes;
}

type Group = 'fixes' | 'updates' | 'changes';

/** The groups in the order they are read, each under its heading. */
const GROUPS: readonly { key: Group; heading: string }[] = [
  { key: 'fixes', heading: 'Fixes' },
  { key: 'updates', heading: 'Updates' },
  { key: 'changes', heading: 'Changes' },
];

/**
 * One release's changes (Figma "Proposal: Update dialog", ChangeGroupLabel and ChangeRow): each
 * group under its heading, a dot before each change. A group with nothing in it is left out.
 */
export function ReleaseNotesList({ notes }: ReleaseNotesListProps) {
  return (
    <div className="flex flex-col gap-4">
      {GROUPS.map(({ key, heading }) => {
        const changes = notes[key] ?? [];
        if (changes.length === 0) return null;
        return (
          <section key={key} className="flex flex-col gap-2">
            <h3 className="text-sm/5 font-semibold text-content-secondary">{heading}</h3>
            <ul className="flex flex-col gap-2">
              {changes.map((change, index) => (
                // A release's list never changes order, and two changes may read alike.
                <li key={`${key}-${index}`} className="flex gap-2 text-sm/5 text-content-primary">
                  <span
                    aria-hidden
                    className="mt-1.75 size-1.5 shrink-0 rounded-full bg-content-tertiary"
                  />
                  {change}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
