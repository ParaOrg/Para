// First, so what fails while the page's other modules load is heard (error-reports.ts).
import './start-error-reports';

import { createClient } from '@supabase/supabase-js';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import 'maplibre-gl/dist/maplibre-gl.css';
import '@/styles/global.css';
import './studio.css';
import { setBeside } from '@/features/routes/model/beside-slot';
import { besideReader } from '@/features/routes/model/beside-source';
import { besideStops } from '@/features/routes/model/stops-along';
import { setSupabase, startStudioBasemap, supabaseConfig } from '@/features/studio';
import type { Database } from '@/shared/types/database.types';
import { ErrorBoundary } from '@/shared/ui/error-boundary';

import { StudioApp } from './studio-app.tsx';
import { StudioErrorScreen } from './studio-error-screen';

// The entry point decides how this page talks to Supabase; everything else
// reads the client it sets here. Default auth settings: the editor keeps a
// session and finishes password-reset links.
if (supabaseConfig) setSupabase(createClient<Database>(supabaseConfig.url, supabaseConfig.key));

// The studio's lines have no line files to read their beside stops from, so it works them out
// itself; the public page reads the files and never loads the rule (beside-slot.ts).
setBeside(besideReader(besideStops));

// Before the map is made, which opens on the style it finds there.
startStudioBasemap();

const root = document.getElementById('root');
if (!root) throw new Error('studio/index.html has no #root element to mount the studio in.');

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary fallback={<StudioErrorScreen />}>
      <StudioApp />
    </ErrorBoundary>
  </StrictMode>,
);
