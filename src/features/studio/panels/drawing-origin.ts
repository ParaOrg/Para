import { createContext, type ReactNode } from 'react';

import type { TransportMode } from '@/features/routes/model/routes';

/** What a new route's form is given by what its line was drawn from: a contributor's recording. */
export interface DrawingOrigin {
  /** The mode the form opens on; null where it says none. */
  mode: TransportMode | null;
  /** Under the Transportation mode, by the one that is picked. */
  hintOf: (mode: TransportMode) => string | undefined;
  /** What came along with the line and what did not. */
  section: ReactNode;
}

/** A context, as SaveSourceContext is: only the form's own fields have a use for it. */
export const DrawingOriginContext = createContext<DrawingOrigin | null>(null);
