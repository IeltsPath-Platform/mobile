import { useQuery, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAuth } from '@/src/features/auth/auth-provider';
import { studySettingsApi, studySettingsQueryKey } from '@/src/features/settings/study-settings-api';
import type { PageResponse } from '@/src/features/vocab/api';

export function nextPage<T>(last: PageResponse<T>, pages: PageResponse<T>[]) {
  return last.items.length && pages.reduce((count, page) => count + page.items.length, 0) < last.total ? last.page + 1 : undefined;
}

/** `exceptEditor` keeps the open deck editor's own (expensive, stateful) query from refetching under the user. */
export function invalidateFlashcards(client: QueryClient, exceptEditor = false) {
  return Promise.all([
    client.invalidateQueries({
      queryKey: ['flashcards'],
      predicate: exceptEditor ? (query) => query.queryKey[1] !== 'deck-editor' : undefined,
    }),
    client.invalidateQueries({ queryKey: ['vocab', 'achievements'] }),
  ]);
}

export function useDebouncedSearch(value: string) {
  const [debounced, setDebounced] = useState(value.trim());
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value.trim()), 350);
    return () => clearTimeout(timer);
  }, [value]);
  return debounced;
}

export function useFlashcardAccess() {
  const { authEnabled, status } = useAuth();
  return authEnabled && status === 'authenticated';
}

export function useStudyTimezone() {
  const enabled = useFlashcardAccess();
  const settings = useQuery({ queryKey: studySettingsQueryKey, queryFn: studySettingsApi.get, enabled, staleTime: 300_000 });
  return settings.data?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'Asia/Ho_Chi_Minh';
}
