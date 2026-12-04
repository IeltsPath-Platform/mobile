import { apiRequest } from '@/src/lib/api-client';

/** The learner's study settings kept by Learning: only the timezone that days and reminders are counted in. */
export type StudySettings = { timezone: string };

export const studySettingsQueryKey = ['study-settings'] as const;

export const studySettingsApi = {
  get: () => apiRequest<StudySettings>('/api/learning/me/settings', { auth: true }),
  updateTimezone: (timezone: string) => apiRequest<StudySettings>('/api/learning/me/settings', {
    method: 'PUT',
    body: { timezone },
    auth: true,
  }),
};
