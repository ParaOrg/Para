import type { ComponentProps } from 'react';

import { setBeside } from '@/features/routes/model/beside-slot';
import { besideReader } from '@/features/routes/model/beside-source';
import { besideStops } from '@/features/routes/model/stops-along';
import { startStudioBasemap } from '@/features/studio';

import { StudioPages } from './studio-pages';
import { Workshop } from './workshop';

// The studio's lines have no line files to read their beside stops from, so it works them out
// itself; the public page reads the files and never loads the rule (beside-slot.ts).
setBeside(besideReader(besideStops));

// Before the map is made, which opens on the style it finds there.
startStudioBasemap();

/** The room behind the door: the studio's pages over the workshop. A chunk of its own (lazy-workshop-room.tsx). */
export function WorkshopRoom(props: ComponentProps<typeof Workshop>) {
  return (
    <StudioPages>
      <Workshop {...props} />
    </StudioPages>
  );
}
