import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { addRecentSearch, parseRecentSearches } from './dictionary-model';

const KEY = 'flashcards.dictionary-recent';

/** Last dictionary searches, remembered on the phone. Storage failures only mean the list is not kept. */
export function useRecentSearches() {
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (active) setRecent((current) => (current.length ? current : parseRecentSearches(raw)));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const remember = useCallback((term: string) => {
    setRecent((current) => {
      const next = addRecentSearch(current, term);
      void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);
  const clear = useCallback(() => {
    setRecent([]);
    void AsyncStorage.removeItem(KEY).catch(() => undefined);
  }, []);
  return { recent, remember, clear };
}
