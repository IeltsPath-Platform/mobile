import { describe, expect, it } from 'vitest'
import { countReviews, dateText, dateTimeText, joinReviews, reviewKindText, reviewRoute, reviewSizeText, sourceText, taskText, viewReviews } from '@/src/features/practice/model/examiner-reviews-view'
import type { ExaminerReviewItem } from '@/src/features/practice/api/examiner-reviews'
import type { MyGradingJob } from '@/src/features/practice/api/grading-jobs'

const id = (n: number) => `30000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const item = (n: number, requestedAt: string): ExaminerReviewItem => ({
  submissionId: id(n), reviewSubmissionId: id(100 + n), source: 'FREE_WRITING', task: 'TASK_2', promptPreview: `Prompt ${n}`, wordCount: 250, requestedAt,
})
const job = (n: number, overrides: Partial<MyGradingJob> = {}): MyGradingJob => ({
  id: id(200 + n), reviewSubmissionId: id(100 + n), skill: 'WRITING', source: 'PRACTICE', state: 'WAITING', examinerId: id(9),
  requestedAt: '2026-10-25T01:00:00Z', deadline: '2026-10-27T01:00:00Z', canChoose: false, canCancel: false, changesLeft: 2, createdAt: '2026-10-25T01:00:00Z', ...overrides,
})

describe('the learner list of essays sent to a teacher', () => {
  const items = [item(1, '2026-10-20T01:00:00Z'), item(2, '2026-10-22T01:00:00Z'), item(3, '2026-10-24T01:00:00Z')]
  const jobs = [
    job(1, { state: 'COMPLETED', band: 6.5, completedAt: '2026-10-21T01:00:00Z' }),
    job(2, { state: 'COMPLETED', band: 7, completedAt: '2026-10-23T01:00:00Z' }),
  ]

  it('joins each essay with its job by the review id: graded ones carry the band, the rest wait', () => {
    const rows = joinReviews(items, jobs)

    expect(rows.map((row) => [row.done, row.band])).toEqual([[true, 6.5], [true, 7], [false, null]])
    expect(rows[2].job).toBeNull()
  })

  it('treats an essay as waiting when its job is not in the list, and ignores a band of a job that is not finished', () => {
    const rows = joinReviews([item(4, '2026-10-24T01:00:00Z')], [job(4, { state: 'WAITING', band: 5 })])

    expect(rows[0].done).toBe(false)
    expect(rows[0].band).toBeNull()
  })

  it('shows graded essays first, the newest grade first, then the waiting ones', () => {
    const rows = joinReviews(items, jobs)

    expect(viewReviews(rows, 'ALL').map((row) => row.submissionId)).toEqual([id(2), id(1), id(3)])
    expect(viewReviews(rows, 'DONE').map((row) => row.submissionId)).toEqual([id(2), id(1)])
    expect(viewReviews(rows, 'WAITING').map((row) => row.submissionId)).toEqual([id(3)])
    expect(countReviews(rows)).toEqual({ ALL: 3, DONE: 2, WAITING: 1 })
  })

  it('keeps a cancelled request out of the waiting ones, shows it last, and gives it no band', () => {
    const rows = joinReviews(items, [...jobs, job(3, { state: 'CANCELLED' })])

    expect(rows[2].cancelled).toBe(true)
    expect(rows[2].done).toBe(false)
    expect(viewReviews(rows, 'ALL').map((row) => row.submissionId)).toEqual([id(2), id(1), id(3)])
    expect(viewReviews(rows, 'WAITING')).toEqual([])
    expect(countReviews(rows)).toEqual({ ALL: 3, DONE: 2, WAITING: 0 })
  })

  it('names the task and the source in the learner words', () => {
    expect(taskText('TASK_1')).toBe('Task 1')
    expect(taskText(null)).toBe('Writing')
    expect(sourceText('FREE_WRITING')).toBe('Luyện viết tự do')
    expect(sourceText('LESSON_BLOCK')).toBe('Bài học')
    expect(sourceText(undefined)).toBe('Bài viết')
    expect(dateText('not a date')).toBe('')
  })

  it('writes a moment as time then date, and nothing for a moment that is missing or invalid', () => {
    expect(dateTimeText('2026-11-05T15:30:00')).toBe('15:30, 5/11/2026')
    expect(dateTimeText(null)).toBe('')
    expect(dateTimeText('not a date')).toBe('')
  })
})

describe('Speaking answers in the examiner list', () => {
  const essay = { skill: 'WRITING', submissionId: 'w1', task: 'TASK_2', source: 'PRACTICE_ITEM', wordCount: 260 }
  const speaking = { skill: 'SPEAKING', submissionId: 's1', task: 'FULL', source: 'SPEAKING_PRACTICE', wordCount: 0 }

  it('opens each answer on the result screen of its skill', () => {
    expect(reviewRoute(essay)).toBe('/practice/writing-result/w1')
    expect(reviewRoute(speaking)).toBe('/practice/speaking-result/s1')
    // An older server sends no skill: the item is an essay.
    expect(reviewRoute({ ...essay, skill: null })).toBe('/practice/writing-result/w1')
  })

  it('names the scope of a Speaking answer and gives no word count', () => {
    expect(reviewKindText(speaking)).toBe('Speaking · Cả bài')
    expect(reviewKindText({ ...speaking, task: 'PART' })).toBe('Speaking · Theo part')
    expect(reviewSizeText(speaking)).toBe('')
    expect(reviewSizeText(essay)).toBe(' · 260 từ')
  })
})
