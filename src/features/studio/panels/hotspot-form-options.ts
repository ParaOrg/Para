import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';

import type { SaveToast } from './save-toasts';
import type { Drawing } from '../drawing/use-drawing';

/** What a hotspot's sidebar (HotspotPanel) and its form (useHotspotForm) are given. */
export interface HotspotFormOptions {
  draw: Pick<Drawing, 'area' | 'controlPoints' | 'entryPoints' | 'cancel'>;
  /** The hotspot being edited, or null for a new one. */
  existing: HotspotRow | null;
  /** For an existing terminal: the directions currently linked to it. */
  existingLinks: string[];
  /** Every saved direction — the terminal checklist and the hintuan preview. */
  directions: DirectionRow[];
  /** Every saved hotspot, so the informal-name box can offer the names already in use. */
  hotspots?: HotspotRow[];
  /** The hotspot is published and has no draft: Published until its outline or a field changes. */
  isPublished?: boolean;
  /** Hears the hotspot a save stored as a draft. */
  onDrafted?: (hotspotId: string) => void;
  /** Hears the hotspot a publish made published: the map has changed. */
  onPublished?: (hotspotId: string) => void;
  /**
   * A save was refused, the hotspot being published anew since the form opened. The refusal waits
   * for it, so what is opened next is what is published; it settles even if that can't be read.
   */
  onConflict?: () => Promise<void>;
  /** The editor's own draft of the hotspot was dropped (Discard draft). */
  onDiscarded?: (said: SaveToast) => void;
}
