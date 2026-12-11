// Ported from frontend/src/features/practice/history/historyLoaders.ts.
import { apiRequest } from '@/src/lib/api-client';
import { queryClient } from '@/src/lib/query-client';

import { getPracticeHistory, searchReadingTests } from '../api/attempts';
import { listExaminerReviews, type ExaminerReviewItem } from '../api/examiner-reviews';
import { getMyGradingJobs } from '../api/grading-jobs';
import { HISTORY_PAGE_SIZE, listSubmissionHistory, type SubmissionHistoryItem } from '../api/history';
import { joinReviews } from './examiner-reviews-view';
import { historyTitleMap, historyTitleRequests } from './history-titles';
import { courseRow, freeRow, knowledgeRow, practiceRow, type HistoryNames, type HistoryRow, type TeacherOutcome } from './history-view';

export interface HistoryPage { rows: HistoryRow[]; hasNext: boolean }

const NAMES_STALE_MS = 5 * 60_000;
const REVIEW_PAGE_SIZE = 50;
const MAX_REVIEW_PAGES = 6;

function cachedList<T>(path: string) {
  return queryClient.fetchQuery({ queryKey: ['practice', 'history-names', path], queryFn: () => apiRequest<T[]>(path, { auth: true }), staleTime: NAMES_STALE_MS }).catch((): T[] => []);
}

/** The names of the topics and courses a page mentions; a name that cannot be read is left out. */
async function resolveNames(items: readonly SubmissionHistoryItem[]): Promise<HistoryNames> {
  const [topics, courses] = await Promise.all([
    items.some((item) => item.topicId) ? cachedList<{ topicId: string; name: string }>('/api/learning/topics') : Promise.resolve([]),
    items.some((item) => item.courseId) ? cachedList<{ courseId: string; name: string }>('/api/learning/courses') : Promise.resolve([]),
  ]);
  return {
    topics: new Map(topics.map((topic) => [topic.topicId, topic.name] as const)),
    courses: new Map(courses.map((course) => [course.courseId, course.name] as const)),
  };
}

export async function loadCourseHistory(page: number): Promise<HistoryPage> {
  const result = await listSubmissionHistory('COURSE', null, page);
  const names = await resolveNames(result.items);
  return { rows: result.items.map((item) => courseRow(item, names)), hasNext: result.hasNext };
}

/**
 * How each answer sent to a teacher stands, by the id of the answer. Learning lists what was sent and Assessment holds the
 * jobs, so the two are joined here. When either cannot be read the answers simply count as waiting.
 */
async function loadTeacherOutcomes(): Promise<ReadonlyMap<string, TeacherOutcome>> {
  const readReviews = async () => {
    const items: ExaminerReviewItem[] = [];
    for (let page = 0; page < MAX_REVIEW_PAGES; page++) {
      const result = await listExaminerReviews(page, REVIEW_PAGE_SIZE);
      items.push(...result.items);
      if (!result.hasNext) break;
    }
    return items;
  };
  try {
    const [items, jobs] = await Promise.all([readReviews(), getMyGradingJobs()]);
    return new Map(joinReviews(items, jobs).map((row) => [row.submissionId, { state: row.done ? 'DONE' : row.cancelled ? 'CANCELLED' : 'WAITING', band: row.band }] as const));
  } catch {
    return new Map();
  }
}

export async function loadFreeHistory(skill: 'WRITING' | 'SPEAKING', page: number): Promise<HistoryPage> {
  const result = await listSubmissionHistory('FREE', skill, page);
  const sentToTeacher = result.items.some((item) => item.status === 'AWAITING_EXAMINER');
  const teacher = sentToTeacher ? await loadTeacherOutcomes() : undefined;
  return { rows: result.items.map((item) => freeRow(item, teacher?.get(item.id))), hasNext: result.hasNext };
}

export async function loadKnowledgeHistory(page: number): Promise<HistoryPage> {
  const result = await listSubmissionHistory('KNOWLEDGE', null, page);
  return { rows: result.items.map(knowledgeRow), hasNext: result.hasNext };
}

/** Submitted Listening/Reading attempts of the practice bank, named by their tests. */
export async function loadBankHistory(skill: 'LISTENING' | 'READING', page: number, size = HISTORY_PAGE_SIZE): Promise<HistoryPage> {
  const result = await getPracticeHistory(skill, page, size);
  const submitted = result.items.filter((item) => item.status === 'SUBMITTED');
  const responses = await Promise.all(historyTitleRequests(submitted).map(async (request) => ({
    scope: request.scope,
    items: (await searchReadingTests({ skill, scope: request.scope, only: request.only, page: 0, size: 50 }).catch(() => ({ items: [] }))).items,
  })));
  const titles = historyTitleMap(responses);
  return { rows: submitted.map((item) => practiceRow(item, titles)), hasNext: (result.page + 1) * result.size < result.totalElements };
}
