import { useState } from 'react';

import type { CityChoice } from './signboard-cities';

interface OpenedCard {
  signboardId: string;
  group: string;
}

/** What the collection shows, kept while a signboard is open in its place. */
export interface CollectionView {
  search: string;
  city: CityChoice;
  /** The card last opened, which the focus comes back to: its board may stand in two groups. */
  opened: OpenedCard | null;
  setSearch: (search: string) => void;
  setCity: (city: CityChoice) => void;
  setOpened: (card: OpenedCard | null) => void;
}

/** The collection's search and city. A search looks in every city, whichever was picked before it. */
export function useCollectionView(): CollectionView {
  const [search, setSearch] = useState('');
  const [city, setCity] = useState<CityChoice>('all');
  const [opened, setOpened] = useState<OpenedCard | null>(null);
  return {
    search,
    city,
    opened,
    setSearch: (typed) => {
      setSearch(typed);
      setCity('all');
    },
    setCity,
    setOpened,
  };
}
