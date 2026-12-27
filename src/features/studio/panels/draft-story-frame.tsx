import type { Session } from '@supabase/supabase-js';
import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { createQueryClient } from '@/shared/lib/query-client';

import { StudioSessionContext } from '../auth/use-studio-session';
import { editorKeys } from '../data/editor-keys';
import { reviewKeys } from '../data/review-keys';
import type { DraftRow } from '../data/review-schema';

/** The editor looking: signed in as `me`. */
const SESSION: Session = {
  access_token: 'story',
  refresh_token: 'story',
  expires_in: 3600,
  token_type: 'bearer',
  user: {
    id: 'me',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-11-01T00:00:00Z',
  },
};

const NAMES = { ana: 'Ana Reyes', ben: 'Ben Cruz' };

interface DraftStoryFrameProps {
  /** What the database would answer for each draft's own row. */
  drafts?: readonly DraftRow[];
  /** The editors with a name on file, by account. */
  names?: Record<string, string>;
  children: ReactNode;
}

/** The studio around a draft's panel in a story, which has no database: an editor, names and drafts already read. */
export function DraftStoryFrame({ drafts = [], names = NAMES, children }: DraftStoryFrameProps) {
  const [client] = useState(() => {
    const made = createQueryClient();
    made.setDefaultOptions({ queries: { staleTime: Infinity, retry: false } });
    for (const draft of drafts)
      made.setQueryData(reviewKeys.draftOf(draft.kind, draft.subject_id), draft);
    made.setQueryData(editorKeys.names(), new Map(Object.entries(names)));
    return made;
  });
  return (
    <QueryClientProvider client={client}>
      <StudioSessionContext value={SESSION}>
        <div data-map-box className="@container relative h-160 bg-para-surface-page">
          {children}
        </div>
      </StudioSessionContext>
    </QueryClientProvider>
  );
}
