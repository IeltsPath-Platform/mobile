import type { NotebookSummary, UnderstandingLevel } from '@/src/features/flashcards/notebook-api';

export const LEVEL_ORDER: UnderstandingLevel[] = ['UNKNOWN', 'FAMILIAR', 'LEARNING', 'MASTERED'];

/** Theme colour key per understanding level, resolved against the active palette by the UI. */
export const LEVEL_TONE: Record<UnderstandingLevel, 'danger' | 'warning' | 'accent' | 'success'> = {
  UNKNOWN: 'danger',
  FAMILIAR: 'warning',
  LEARNING: 'accent',
  MASTERED: 'success',
};

const DAY_MS = 86_400_000;
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

export type RelativeDue = { text: string; isDue: boolean };

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Due text matching the server's `dueNow`, which counts `next_review_at IS NULL OR next_review_at <= now`:
 * an unscheduled card is "Chưa ôn" (counted as due), a time already passed is due, a later time today
 * shows its clock time as not yet due, and other days count calendar days.
 */
export function formatRelativeDue(nextReviewAt: string | null | undefined, now: Date = new Date()): RelativeDue {
  if (!nextReviewAt) return { text: 'Chưa ôn', isDue: true };
  const due = new Date(nextReviewAt);
  if (Number.isNaN(due.getTime())) return { text: 'Chưa ôn', isDue: true };
  const days = Math.round((startOfDay(due) - startOfDay(now)) / DAY_MS);
  if (days < 0) return { text: `Quá hạn ${-days} ngày`, isDue: true };
  if (days === 0) {
    if (due.getTime() <= now.getTime()) return { text: 'Đến hạn hôm nay', isDue: true };
    return { text: `Ôn lúc ${pad(due.getHours())}:${pad(due.getMinutes())}`, isDue: false };
  }
  return { text: `Còn ${days} ngày`, isDue: false };
}

export type LevelCountOption = { value: UnderstandingLevel; count: number };

/** Per-level counts for the filter chips, always in canonical order; missing levels count as 0. */
export function levelCountOptions(byLevel: NotebookSummary['byLevel'] | undefined | null): LevelCountOption[] {
  return LEVEL_ORDER.map((value) => ({ value, count: byLevel?.[value] ?? 0 }));
}

export function toggleLevel(selected: UnderstandingLevel[], value: UnderstandingLevel): UnderstandingLevel[] {
  const next = selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value];
  return LEVEL_ORDER.filter((item) => next.includes(item));
}

/** Value of the study route `level` param; undefined when nothing is selected. */
export function levelRouteParam(selected: UnderstandingLevel[]): string | undefined {
  const ordered = LEVEL_ORDER.filter((item) => selected.includes(item));
  return ordered.length ? ordered.join(',') : undefined;
}

/** Cards matching the selected levels, from summary counts (selected empty means every card). */
export function selectedLevelTotal(byLevel: NotebookSummary['byLevel'] | undefined | null, selected: UnderstandingLevel[]): number {
  const options = levelCountOptions(byLevel);
  return options.filter((option) => !selected.length || selected.includes(option.value)).reduce((sum, option) => sum + option.count, 0);
}
