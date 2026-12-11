import { beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/src/lib/api-client', () => {
  class ApiError extends Error {
    readonly status: number
    readonly code?: string
    constructor(status: number, message: string, code?: string) { super(message); this.status = status; this.code = code }
  }
  return { apiRequest: request, ApiError }
})
import { ApiError } from '@/src/lib/api-client'
import { examinerFallbackMessage, sendExaminerFallback } from '@/src/features/practice/api/examiner-fallback'

const fail = (status: number, code?: string, message = 'server text') =>
  new (ApiError as unknown as new (s: number, m: string, c?: string) => Error)(status, message, code)

describe('sending a submission to a teacher after the AI failed', () => {
  beforeEach(() => request.mockReset())

  it('posts a Writing essay with no body and returns the sends left today', async () => {
    request.mockResolvedValue({ submissionId: 'a', status: 'AWAITING_EXAMINER', remainingToday: 2 })

    await expect(sendExaminerFallback('w-1', 'WRITING')).resolves.toBe(2)
    expect(request).toHaveBeenCalledWith('/api/learning/writing-submissions/w-1/examiner-fallback', { method: 'POST', auth: true })
  })

  it('posts a Speaking answer with the learner consent', async () => {
    request.mockResolvedValue({ remainingToday: 0 })

    await expect(sendExaminerFallback('s-1', 'SPEAKING')).resolves.toBe(0)
    expect(request).toHaveBeenCalledWith('/api/learning/speaking-practice/submissions/s-1/examiner-fallback', { method: 'POST', auth: true, body: { consent: true } })
  })

  it('escapes the id in the path', async () => {
    request.mockResolvedValue({ remainingToday: 1 })

    await sendExaminerFallback('a/b', 'WRITING')
    expect(request.mock.calls[0]![0]).toBe('/api/learning/writing-submissions/a%2Fb/examiner-fallback')
  })
})

describe('the message for a failed send', () => {
  it.each([
    [402, 'INSUFFICIENT_POINTS', 'Số point chưa đủ'],
    [409, 'EXAMINER_FALLBACK_NOT_ALLOWED', 'không gửi giáo viên chấm được'],
    [409, 'REVIEW_ESSAY_AI_ONLY', 'chỉ do AI chấm'],
    [422, 'CONSENT_REQUIRED', 'đồng ý'],
    [429, 'EXAMINER_FALLBACK_LIMIT', 'hết lượt gửi'],
    [503, 'EXAMINER_FALLBACK_UNAVAILABLE', 'chỉ bị trừ phí một lần'],
    [503, 'PAYMENT_UNAVAILABLE', 'chỉ bị trừ phí một lần'],
  ])('explains %s %s in Vietnamese without a code', (status, code, part) => {
    const text = examinerFallbackMessage(fail(status, code))

    expect(text).toContain(part)
    expect(text).not.toMatch(/[A-Z]{4,}_[A-Z]/)
  })

  it.each(['EXAMINER_FALLBACK_UNAVAILABLE', 'PAYMENT_UNAVAILABLE', undefined])('does not claim nothing was charged on a 503 (%s)', (code) => {
    expect(examinerFallbackMessage(fail(503, code))).not.toContain('chưa bị trừ')
  })

  it('falls back on the status when the code is unknown', () => {
    expect(examinerFallbackMessage(fail(402, 'SOMETHING'))).toContain('Số point chưa đủ')
  })

  it('keeps the gateway wait message for a plain 429', () => {
    expect(examinerFallbackMessage(fail(429, 'RATE_LIMITED', 'Bạn thao tác quá nhanh, hãy đợi 5 giây.'))).toBe('Bạn thao tác quá nhanh, hãy đợi 5 giây.')
  })

  it('has a safe text for an error that is not from the server', () => {
    expect(examinerFallbackMessage(new Error('boom'))).toBe('Chưa gửi được bài cho giáo viên. Hãy thử lại sau.')
  })
})
