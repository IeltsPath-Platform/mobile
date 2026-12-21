import { useQuery } from '@tanstack/react-query';

import { placementApi } from './api';

/** The AI's detail behind a placement result. It is an extra: when it cannot be read the report keeps its bands and comments. */
export function useTestGrades(attemptId: string, enabled = true) {
  return useQuery({
    queryKey: ['placement', 'test-grades', attemptId],
    queryFn: ({ signal }) => placementApi.testGrades(attemptId, signal),
    enabled,
    staleTime: 60_000,
  });
}
