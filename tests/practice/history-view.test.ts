import { describe, expect, it } from 'vitest'
import type { ReadingHistoryItem } from '@/src/features/practice/api/attempts'
import type { SubmissionHistoryItem } from '@/src/features/practice/api/history'
import { freeRow, knowledgeRow, practiceRow } from '@/src/features/practice/model/history-view'

const id = (n: number) => `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const item = (overrides: Partial<SubmissionHistoryItem>): SubmissionHistoryItem => ({
  kind: 'PRACTICE', id: id(1), submittedAt: '2026-11-14T10:00:00Z', ...overrides,
})
describe('a line of the knowledge point practice', () => {
  it('names the point, scores the set and opens it with the way back to this tab', () => {
    const row = knowledgeRow(item({ kind: 'KP_PRACTICE', skill: 'WRITING', correctCount: 3, totalCount: 4, passed: true, attemptId: id(5),
      knowledgePointId: id(6), knowledgePointCode: 'TREND', knowledgePointName: 'Từ vựng xu hướng' }))

    expect(row.title).toBe('Từ vựng xu hướng')
    expect(row.meta).toBe('Luyện theo kiến thức · Writing')
    expect(row.mark).toEqual({ label: 'Điểm', value: '75%' })
    expect(row.facts).toContain('Đúng 3/4 câu')
    expect(row.status).toBe('Đạt')
    expect(row.href).toBe(`/learn/practice/${id(5)}`)
  })

  it('falls back to a plain name when the catalog gave none, and marks a set that did not pass', () => {
    const row = knowledgeRow(item({ kind: 'KP_PRACTICE', skill: null, correctCount: 1, totalCount: 4, passed: false, attemptId: id(5) }))

    expect(row.title).toBe('Điểm kiến thức')
    expect(row.meta).toBe('Luyện theo kiến thức')
    expect(row.tone).toBe('late')
    expect(row.status).toBe('Chưa đạt')
  })
})

describe('a line of the free practice history', () => {
  it('labels a free essay and a free speaking submission', () => {
    const essay = freeRow(item({ kind: 'WRITING', task: 'TASK_1', promptPreview: 'The table shows…', band: 5, status: 'GRADED' }))
    const speaking = freeRow(item({ kind: 'SPEAKING', band: 6.5, status: 'GRADED' }))

    expect(essay.meta).toBe('Task 1 · Luyện tập tự do')
    expect(essay.title).toBe('The table shows…')
    expect(speaking.meta).toBe('Luyện tập tự do · Speaking')
    expect(speaking.href).toBe(`/practice/speaking/submissions/${id(1)}/result`)
  })

  it('names a speaking practice by its test and the parts recorded, and keeps a plain label without them', () => {
    const named = freeRow(item({ kind: 'SPEAKING', promptPreview: 'Speaking Practice Test 2', partNos: [1, 2], status: 'GRADED' }))

    expect(named.title).toBe('Speaking Practice Test 2')
    expect(named.meta).toBe('Luyện tập tự do · Speaking · Part 1, 2')
    expect(freeRow(item({ kind: 'SPEAKING', status: 'GRADED' })).title).toBe('Bài Speaking')
  })

  it('tells a speaking answer the AI could not grade from one still being graded', () => {
    expect(freeRow(item({ kind: 'SPEAKING', status: 'NEEDS_EXAMINER' })).status).toBe('AI chưa chấm được')
    const queued = freeRow(item({ kind: 'SPEAKING', status: 'QUEUED' }))
    expect(queued.status).toBe('Đang chấm')
    expect(queued.mark).toBeNull()
  })

  it.each(['WRITING', 'SPEAKING'])('completes a %s answer sent to a teacher with how the teacher work stands', (kind) => {
    const sent = item({ kind, status: 'AWAITING_EXAMINER' })
    const done = freeRow(sent, { state: 'DONE', band: 5.5 })

    expect(done.status).toBe('Đã chấm')
    expect(done.mark).toEqual({ label: 'Band', value: '5.5' })
    expect(freeRow(sent, { state: 'CANCELLED', band: null }).status).toBe('Đã hủy yêu cầu')
    expect(freeRow(sent, { state: 'WAITING', band: null }).status).toBe('Chờ giáo viên chấm')
    expect(freeRow(sent).status).toBe('Chờ giáo viên chấm')
  })

  it('keeps an AI grade even when the answer also has a teacher job', () => {
    expect(freeRow(item({ kind: 'WRITING', status: 'GRADED', band: 6 }), { state: 'DONE', band: 7 }).mark).toEqual({ label: 'Band', value: '6.0' })
  })

  it('shows a submitted Reading or Listening attempt with its test title and score, and opens its result', () => {
    const attempt: ReadingHistoryItem = {
      attemptId: id(8), packageId: id(40), packageVersionId: id(41), skill: 'READING', scope: 'PART', partNos: [2], status: 'SUBMITTED',
      submittedAt: '2026-11-13T09:00:00Z', percent: 76.4,
    }
    const titles = new Map([[`PART:${id(40)}:2`, 'Cambridge 17 Test 1']])

    const row = practiceRow(attempt, titles)
    expect(row.title).toBe('Cambridge 17 Test 1')
    expect(row.meta).toBe('Reading · Passage 2')
    expect(row.mark).toEqual({ label: 'Điểm', value: '76%' })
    expect(row.href).toBe(`/practice/reading/attempts/${id(8)}/result`)

    const listening = practiceRow({ ...attempt, skill: 'LISTENING', scope: 'FULL', partNos: [] }, new Map())
    expect(listening.title).toBe('Bài Listening')
    expect(listening.meta).toBe('Listening · Full test')
    expect(listening.href).toBe(`/practice/listening/attempts/${id(8)}/result`)
  })
})
