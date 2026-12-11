import { describe, expect, it, vi } from 'vitest'
vi.mock('@/src/lib/api-client', () => ({ apiRequest: vi.fn(), ApiError: class extends Error {} }))
import { parseGradingJobs } from '@/src/features/practice/api/grading-jobs'

const id = (n: number) => `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const raw = (n: number, overrides: Record<string, unknown> = {}) => ({
  id: id(n), reviewSubmissionId: id(100 + n), skill: 'WRITING', source: 'PRACTICE', state: 'WAITING', examinerId: id(9),
  canChoose: false, changesLeft: 2, createdAt: '2026-12-01T01:00:00Z', ...overrides,
})

describe('the learner list of grading jobs', () => {
  it('reads a job the system sent to the examiner pool after an AI failure', () => {
    const jobs = parseGradingJobs([raw(1, { state: 'IN_POOL', examinerId: null, systemSent: true, canCancel: true, cancelAt: '2026-12-05T01:00:00Z' })])

    expect(jobs).toHaveLength(1)
    expect(jobs[0]).toMatchObject({ state: 'IN_POOL', systemSent: true, canCancel: true })
  })

  it('keeps the jobs it can read when one has a state or shape it does not know', () => {
    const jobs = parseGradingJobs([raw(1, { state: 'COMPLETED', band: 6.5 }), raw(2, { state: 'SOMETHING_NEW' }), { id: 'not-a-job' }, raw(3)])

    expect(jobs.map((job) => job.id)).toEqual([id(1), id(3)])
  })

  it('still rejects a response that is not a list', () => {
    expect(() => parseGradingJobs({ jobs: [] })).toThrow()
  })
})
