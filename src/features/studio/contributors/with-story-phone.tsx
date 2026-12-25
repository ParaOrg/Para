import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/shared/lib/query-client';

import { STORY_JEEP } from './contributor-story-data';
import { contributionKeys } from '../data/contribution-keys';
import type { ContributorInfo } from '../data/contributor-read';

interface WithStoryPhoneProps {
  info?: ContributorInfo;
  children: ReactNode;
}

const ACTIVE: ContributorInfo = { uploadCount: 4, blockedAt: null, blockNote: '' };

/** For the stories: a studio cache that already holds the recordings' phone, and never asks for it. */
export function WithStoryPhone({ info = ACTIVE, children }: WithStoryPhoneProps) {
  const client = createQueryClient();
  const key = contributionKeys.phone(STORY_JEEP.contributorId ?? '');
  client.setQueryDefaults(key, { staleTime: Infinity });
  client.setQueryData(key, info);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
