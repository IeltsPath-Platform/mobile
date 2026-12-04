import { describe, expect, it } from 'vitest';

import { bandStep, bandTone, daysUntil, feasibility, formatExamMonth, hoursPerWeek, monthToExamDate, paragraphs, poolLabel, skillHighlights, stepLabel, TONE_LABEL, upcomingMonths } from '@/src/features/placement/report';

const now = new Date(2026, 10, 28); // 28/11/2026

describe('placement report', () => {
  it('places a band on the chart, clamping to its ends', () => {
    expect(bandStep(1)).toBe(5.5);
    expect(bandStep(6.3)).toBe(6.5);
    expect(bandStep(9)).toBe(8);
    expect(stepLabel(5.5)).toBe('≤5.5');
    expect(stepLabel(8)).toBe('≥8.0');
    expect(stepLabel(7)).toBe('7.0');
  });

  it('turns survey answers into dates and hours', () => {
    expect(upcomingMonths(now)[0]).toEqual({ label: 'Tháng 12/2026', value: '2026-12' });
    expect(monthToExamDate('2027-02')).toBe('2027-02-28');
    expect(formatExamMonth('2027-02-28')).toBe('Tháng 2/2027');
    expect(formatExamMonth(null)).toBe('Chưa xác định');
    expect(hoursPerWeek(90)).toBe(10.5);
    expect(daysUntil('2026-12-31', now)).toBe(33);
    expect(daysUntil('2026-01-01', now)).toBeNull();
  });

  it('judges whether the goal fits the time left', () => {
    expect(feasibility(5, null, now).tone).toBe('none');
    expect(feasibility(7, { targetBand: 6.5, examDate: null, availableMinutesPerDay: 90 }, now).tone).toBe('done');
    // 1 band at 10.5 h/week ≈ 3.3 months: fits a year, not a month.
    expect(feasibility(6, { targetBand: 7, examDate: '2027-11-30', availableMinutesPerDay: 90 }, now).tone).toBe('ok');
    expect(feasibility(6, { targetBand: 7, examDate: '2026-12-31', availableMinutesPerDay: 90 }, now).tone).toBe('tight');
    expect(feasibility(6, { targetBand: 7, examDate: null, availableMinutesPerDay: 90 }, now).text).toContain('4 tháng');
  });
});


describe('history date', () => {
  it('writes the date and time and ignores an unreadable value', async () => {
    const { formatTakenAt } = await import('@/src/features/placement/report');
    expect(formatTakenAt(new Date(2026, 10, 9, 7, 5).toISOString())).toBe('09/11/2026 · 07:05');
    expect(formatTakenAt('not a date')).toBe('');
  });
});

describe('placement report highlights', () => {
  const order = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'] as const;

  it('reads a band as good, fair or needing work', () => {
    expect(bandTone(7)).toBe('good');
    expect(bandTone(6.5)).toBe('good');
    expect(bandTone(5)).toBe('fair');
    expect(bandTone(4.5)).toBe('weak');
    expect(TONE_LABEL[bandTone(0)]).toBe('Cần cải thiện');
  });

  it('names the strongest and weakest graded skill, ties in test order', () => {
    const bands = new Map<(typeof order)[number], number>([['LISTENING', 0], ['READING', 0], ['SPEAKING', 5]]);
    expect(skillHighlights(bands, order)).toEqual({ strongest: { skill: 'SPEAKING', band: 5 }, weakest: { skill: 'LISTENING', band: 0 } });
  });

  it('has no highlight with one graded skill or all bands equal', () => {
    expect(skillHighlights(new Map([['READING', 6]]), order)).toBeNull();
    expect(skillHighlights(new Map([['READING', 6], ['WRITING', 6]]), order)).toBeNull();
  });

  it('splits a comment into paragraphs', () => {
    expect(paragraphs('Một.\n\n  Hai.\n \nBa.')).toEqual(['Một.', 'Hai.', 'Ba.']);
    expect(paragraphs(null)).toEqual([]);
    expect(paragraphs('Một dòng\nvẫn một đoạn')).toEqual(['Một dòng\nvẫn một đoạn']);
  });

  it('labels the pool the test was drawn from', () => {
    expect(poolLabel('BAND_3_5')).toBe('Đề mức band 3.0 – 5.0');
    expect(poolLabel(null)).toBeNull();
  });
});
