// First, so what fails while the page's other modules load is heard (error-reports.ts).
import './start-error-reports';

import { createClient } from '@supabase/supabase-js';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import 'maplibre-gl/dist/maplibre-gl.css';
import '@/styles/global.css';
import './studio.css';
import { setSupabase, supabaseConfig } from '@/features/studio';
import type { Database } from '@/shared/types/database.types';
import { ErrorBoundary } from '@/shared/ui/error-boundary';

import { preloadWorkshopRoom } from './lazy-workshop-room';
import { StudioApp } from './studio-app.tsx';
import { StudioErrorScreen } from './studio-error-screen';

// The entry point decides how this page talks to Supabase; everything else
// reads the client it sets here. Default auth settings: the editor keeps a
// session and finishes password-reset links.
if (supabaseConfig) setSupabase(createClient<Database>(supabaseConfig.url, supabaseConfig.key));

// Behind the door's own code, which this page's script is.
preloadWorkshopRoom();

const root = document.getElementById('root');
if (!root) throw new Error('studio/index.html has no #root element to mount the studio in.');

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary fallback={<StudioErrorScreen />}>
      <StudioApp />
    </ErrorBoundary>
  </StrictMode>,
);
