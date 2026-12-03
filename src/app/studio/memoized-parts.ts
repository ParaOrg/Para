import { memo } from 'react';

import { MapCreditsDock } from '@/features/routes/map/map-credits-dock';
import { MapView } from '@/features/routes/map/map-view';

import { StudioTopBar } from './studio-top-bar';

/*
 * The workshop's children whose props stay the same while a line is drawn, a
 * route is tapped or a menu is opened. Each of those re-renders the whole
 * workshop; these keep their last render until their props, or a context
 * they read, change. Every prop handed to them must keep its identity.
 */

export const MemoizedMapView = memo(MapView);
export const MemoizedMapCreditsDock = memo(MapCreditsDock);
export const MemoizedStudioTopBar = memo(StudioTopBar);
