// Ported from frontend/src/features/practice/history/submissionHistoryView.ts. Links keep the web paths; routeOf() maps them to app screens.
import { dateText, taskText } from './examiner-reviews-view'
import type { ReadingHistoryItem } from '../api/attempts'
import type { SubmissionHistoryItem } from '../api/history'
const freePracticePath = (attemptId: string) => `/learn/practice/${attemptId}`

/** How a line of the history looks: `done` is a result, `wait` something still being graded, `late` a result that did not pass. */
export type HistoryTone = 'done' | 'wait' | 'late'

export interface HistoryRow {
  key: string
  tone: HistoryTone
  /** The square at the start of the line: a band or a score; null shows the icon of where the line stands. */
  mark: { label: string; value: string } | null
  meta: string
  title: string
  facts: string[]
  status: string
  /** Where the line opens; null when the record has nothing to open. */
  href: string | null
  openLabel: string
}

const SKILL_TEXT: Record<string, string> = { READING: 'Reading', LISTENING: 'Listening', WRITING: 'Writing', SPEAKING: 'Speaking' }
export const skillText = (skill: string | null | undefined) => SKILL_TEXT[skill ?? ''] ?? 'Bài làm'

const bandMark = (band: number | null | undefined) => (band == null ? null : { label: 'Band', value: band.toFixed(1) })
const percentMark = (percent: number | null | undefined) => (percent == null ? null : { label: 'Điểm', value: `${Math.round(percent)}%` })

interface Status { text: string; tone: HistoryTone }

const CANCELLED: Status = { text: 'Đã hủy yêu cầu', tone: 'late' }

/** An essay: graded, or where it stands while it is not. */
function essayStatus(status: string | null | undefined): Status {
  switch (status) {
    case 'GRADED': return { text: 'Đã chấm', tone: 'done' }
    case 'AWAITING_EXAMINER': return { text: 'Chờ giáo viên chấm', tone: 'wait' }
    case 'CANCELLED': return CANCELLED
    case 'PAYMENT_PENDING': return { text: 'Đang hoàn tất', tone: 'wait' }
    default: return { text: 'Đang chấm', tone: 'wait' }
  }
}

function speakingStatus(status: string | null | undefined): Status {
  if (status === 'GRADED') return { text: 'Đã chấm', tone: 'done' }
  // NEEDS_EXAMINER: the AI could not grade it and the learner has not sent it to a teacher; AWAITING_EXAMINER: a teacher holds it.
  if (status === 'AWAITING_EXAMINER') return { text: 'Chờ giáo viên chấm', tone: 'wait' }
  if (status === 'CANCELLED') return CANCELLED
  if (status === 'NEEDS_EXAMINER') return { text: 'AI chưa chấm được', tone: 'wait' }
  return { text: 'Đang chấm', tone: 'wait' }
}

const essayPath = (id: string) => `/practice/writing/submissions/${id}/result`
const speakingPath = (id: string) => `/practice/speaking/submissions/${id}/result`

/** An essay line, for a lesson or for free practice; `where` is the words after the task, such as "Writing trong bài học". */
function essayRow(item: SubmissionHistoryItem, where: string): HistoryRow {
  const status = essayStatus(item.status)
  const revision = item.revisionNo != null && item.revisionNo > 1 ? [`Lần ${item.revisionNo}`] : []
  return {
    key: `${item.kind}:${item.id}`, tone: status.tone, mark: status.tone === 'done' ? bandMark(item.band) : null,
    meta: `${taskText(item.task)} · ${where}`, title: item.promptPreview || 'Bài viết của bạn',
    facts: [`Nộp ${dateText(item.submittedAt)}`, ...revision], status: status.text, href: essayPath(item.id),
    openLabel: status.tone === 'done' ? 'Xem nhận xét' : 'Xem bài',
  }
}

function speakingRow(item: SubmissionHistoryItem, where: string, title: string): HistoryRow {
  const status = speakingStatus(item.status)
  return {
    key: `${item.kind}:${item.id}`, tone: status.tone, mark: status.tone === 'done' ? bandMark(item.band) : null,
    meta: where, title, facts: [`Nộp ${dateText(item.submittedAt)}`], status: status.text, href: speakingPath(item.id),
    openLabel: status.tone === 'done' ? 'Xem nhận xét' : 'Xem bài',
  }
}

/**
 * How the teacher's work on an answer stands, as Assessment knows it. Learning only keeps that the answer was sent (it stays
 * "waiting for a teacher"), so the line is completed with this: a graded one shows its band, a cancelled request says so.
 */
export interface TeacherOutcome { state: 'DONE' | 'CANCELLED' | 'WAITING'; band: number | null }

function afterTeacher(item: SubmissionHistoryItem, teacher: TeacherOutcome | undefined): SubmissionHistoryItem {
  if (item.status !== 'AWAITING_EXAMINER' || !teacher) return item
  if (teacher.state === 'DONE') return { ...item, status: 'GRADED', band: teacher.band }
  if (teacher.state === 'CANCELLED') return { ...item, status: 'CANCELLED' }
  return item
}

/** A line of the free practice tab for Writing or Speaking; `teacher` is what is known of an answer a teacher grades. */
export function freeRow(source: SubmissionHistoryItem, teacher?: TeacherOutcome): HistoryRow {
  const item = afterTeacher(source, teacher)
  if (item.kind === 'SPEAKING') {
    const parts = item.partNos?.length ? ` · Part ${item.partNos.join(', ')}` : ''
    // Submissions made before Learning kept the test title have none.
    return speakingRow(item, `Luyện tập tự do · Speaking${parts}`, item.promptPreview || 'Bài Speaking')
  }
  return essayRow(item, 'Luyện tập tự do')
}

/** A line of the "Luyện theo kiến thức" tab: one free practice set on a knowledge point. */
export function knowledgeRow(item: SubmissionHistoryItem): HistoryRow {
  const total = item.totalCount ?? 0
  const correct = item.correctCount ?? 0
  const passed = item.passed === true
  const name = item.knowledgePointName?.trim() || 'Điểm kiến thức'
  const attemptId = item.attemptId ?? item.id
  return {
    key: `${item.kind}:${item.id}`, tone: passed ? 'done' : 'late', mark: total > 0 ? percentMark((correct / total) * 100) : null,
    meta: item.skill && SKILL_TEXT[item.skill] ? `Luyện theo kiến thức · ${SKILL_TEXT[item.skill]}` : 'Luyện theo kiến thức',
    title: name,
    facts: [`Nộp ${dateText(item.submittedAt)}`, ...(total > 0 ? [`Đúng ${correct}/${total} câu`] : [])],
    status: passed ? 'Đạt' : 'Chưa đạt', href: freePracticePath(attemptId), openLabel: 'Xem kết quả',
  }
}

/** The key `historyTitleMap` files a title under, so a practice bank title can be found for a line. */
const titleKey = (item: ReadingHistoryItem) => `${item.scope}:${item.packageId}:${item.scope === 'PART' ? item.partNos[0] ?? '' : ''}`

/** A line of the free practice tab for Listening or Reading (a submitted attempt of the practice bank). */
export function practiceRow(item: ReadingHistoryItem, titles: ReadonlyMap<string, string>): HistoryRow {
  const partNo = item.scope === 'PART' ? item.partNos[0] ?? null : null
  const partWord = item.skill === 'READING' ? 'Passage' : 'Part'
  const skill = skillText(item.skill)
  const title = titles.get(titleKey(item)) ?? `Bài ${skill}${partNo ? ` · ${partWord} ${partNo}` : ''}`
  return {
    key: `ATTEMPT:${item.attemptId}`, tone: 'done', mark: percentMark(item.percent),
    meta: `${skill} · ${partNo ? `${partWord} ${partNo}` : 'Full test'}`, title,
    facts: [`Nộp ${dateText(item.submittedAt)}`], status: 'Đã nộp',
    href: `/practice/${item.skill.toLowerCase()}/attempts/${item.attemptId}/result`, openLabel: 'Xem kết quả',
  }
}

/** Where a history link opens in the app; null for a page that only exists on the website (the learning path). */
export function routeOf(href: string): string | null {
  const essay = /^\/practice\/writing\/submissions\/([^/]+)\/result$/.exec(href);
  if (essay) return `/practice/writing-result/${essay[1]}`;
  const speaking = /^\/practice\/speaking\/submissions\/([^/]+)\/result$/.exec(href);
  if (speaking) return `/practice/speaking-result/${speaking[1]}`;
  const attempt = /^\/practice\/(reading|listening)\/attempts\/([^/]+)\/result$/.exec(href);
  if (attempt) return `/practice/result/${attempt[2]}?skill=${attempt[1]}`;
  return null;
}
