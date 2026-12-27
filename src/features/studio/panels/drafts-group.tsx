import { useId } from 'react';

import type { DraftEntry } from './draft-entries';
import { RouteRow } from './route-row';
import { HotspotIcon } from '../common/hotspot-icon';
import { RideIcon } from '../common/ride-icon';
import { rideTone } from '../common/ride-tones';

interface DraftsGroupProps {
  title: string;
  entries: readonly DraftEntry[];
  onOpen: (id: string) => void;
}

/** The drafts of one group of the Drafts panel, under its name; nothing when it has none. */
export function DraftsGroup({ title, entries, onOpen }: DraftsGroupProps) {
  const headingId = useId();
  if (entries.length === 0) return null;
  return (
    <section className="flex flex-col gap-1">
      <h3 id={headingId} className="text-sm/5 font-semibold">
        {title}
      </h3>
      <ul aria-labelledby={headingId} className="flex flex-col">
        {entries.map(({ id, name, sign, detail }) => (
          <li key={id}>
            <RouteRow
              {...(typeof sign === 'string'
                ? { tone: sign, icon: <HotspotIcon kind={sign} /> }
                : { tone: rideTone(sign), icon: <RideIcon mode={sign?.mode} /> })}
              name={name}
              detail={detail}
              onClick={() => onOpen(id)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
