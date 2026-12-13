import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/lib/api-client', () => ({ apiRequest: vi.fn() }));

import { parseWordDetail } from '@/src/features/vocab/detail-api';
import { availableSections, partOfSpeechLabel, resolveSection } from '@/src/features/vocab/components/word-detail/sections';

const backendItem = {
  id: 'item-1', lemma: 'achieve', ipaUk: '/əˈtʃiːv/', ipaUs: null, audioUkReference: 'https://cdn/uk.mp3',
  frequencyRank: 812, academicWordList: true,
  senses: [
    {
      id: 's1', partOfSpeech: 'VERB', englishDefinition: 'to succeed', vietnameseMeaning: 'đạt được', exampleSentence: 'She achieved it.',
      cefrLevel: 'B1',
      collocations: [{ id: 'c1', phrase: 'achieve a goal', meaningVi: 'đạt mục tiêu', example: null }],
      synonyms: [{ id: 'y1', relatedLemma: 'accomplish', relatedItemId: 'item-2', kind: 'SYNONYM' }],
      antonyms: [{ id: 'a1', relatedLemma: 'fail' }],
      commonMistakes: [{ id: 'm1', wrongUsage: 'achieve to', correctUsage: 'achieve', explanation: 'No "to".' }],
      examples: [{ id: 'e1', sentence: 'He achieved a lot.', translationVi: 'Anh ấy đạt nhiều.' }],
    },
    { id: 's2', englishDefinition: '  ', unknownField: 1 },
  ],
};

describe('parseWordDetail', () => {
  it('flattens the per-sense data of the library service', () => {
    const word = parseWordDetail(backendItem);
    expect(word.lemma).toBe('achieve');
    expect(word.cefrLevel).toBe('B1');
    expect(word.partOfSpeech).toBe('VERB');
    expect(word.audioUk).toBe('https://cdn/uk.mp3');
    expect(word.senses.map((sense) => sense.id)).toEqual(['s1', 's2']);
    expect(word.senses[1].englishDefinition).toBeNull();
    expect(word.collocations).toEqual([{ key: 'c1', phrase: 'achieve a goal', meaning: 'đạt mục tiêu', example: null }]);
    expect(word.thesaurus.map((row) => [row.word, row.relation])).toEqual([['accomplish', 'SYNONYM'], ['fail', 'ANTONYM']]);
    expect(word.mistakes[0]).toMatchObject({ wrong: 'achieve to', correct: 'achieve' });
    expect(word.examples[0]).toMatchObject({ sentence: 'He achieved a lot.', translation: 'Anh ấy đạt nhiều.' });
  });

  it('also reads the item-level shape the web client expects and merges duplicates', () => {
    const word = parseWordDetail({
      id: 'i', lemma: 'run', cefrLevel: 'A1', senses: [{ id: 's', collocations: [{ id: 'c1', phrase: 'run fast' }] }],
      collocations: [{ id: 'c1', phrase: 'run fast', meaning: 'chạy nhanh' }],
      thesaurus: [{ id: 't1', word: 'sprint', relation: 'SYNONYM' }, { id: 't2', word: 'walk', relation: 'ANTONYM' }],
      commonMistakes: [{ id: 'm', mistake: 'runned', correction: 'ran' }],
      examples: [{ id: 'x', sentence: 'I run.', translation: 'Tôi chạy.', audio: 'https://a/x.mp3' }],
    });
    expect(word.cefrLevel).toBe('A1');
    expect(word.collocations).toHaveLength(1);
    expect(word.collocations[0].meaning).toBe('chạy nhanh');
    expect(word.thesaurus.map((row) => row.relation)).toEqual(['SYNONYM', 'ANTONYM']);
    expect(word.mistakes[0]).toMatchObject({ wrong: 'runned', correct: 'ran' });
    expect(word.examples[0].audio).toBe('https://a/x.mp3');
  });

  it('drops malformed rows and tolerates missing lists', () => {
    const word = parseWordDetail({ id: 'i', lemma: 'x', senses: [{ id: 's1' }, { nope: true }, null], collocations: [{ phrase: 5 }, { phrase: '  ' }] });
    expect(word.senses.map((sense) => sense.id)).toEqual(['s1']);
    expect(word.collocations).toEqual([]);
    expect(word.frequencyRank).toBeNull();
    expect(word.academicWordList).toBeNull();
  });

  it('rejects a response without an id or lemma', () => {
    expect(() => parseWordDetail({ lemma: 'x' })).toThrow();
    expect(() => parseWordDetail(null)).toThrow();
  });
});

describe('sections', () => {
  it('lists only sections that have data', () => {
    const empty = parseWordDetail({ id: 'i', lemma: 'x', senses: [{ id: 's' }] });
    expect(availableSections(empty).map((section) => section.id)).toEqual(['senses']);
    const full = parseWordDetail(backendItem);
    expect(availableSections(full).map((section) => section.id)).toEqual(['senses', 'collocations', 'thesaurus', 'mistakes', 'examples']);
  });

  it('keeps a valid chosen section and falls back to the first otherwise', () => {
    const sections = availableSections(parseWordDetail({ id: 'i', lemma: 'x', senses: [{ id: 's' }], examples: [{ sentence: 'Hi.' }] }));
    expect(resolveSection(sections, 'examples')).toBe('examples');
    expect(resolveSection(sections, 'mistakes')).toBe('senses');
    expect(resolveSection([], null)).toBeNull();
  });

  it('names parts of speech in Vietnamese', () => {
    expect(partOfSpeechLabel('PHRASAL_VERB')).toBe('cụm động từ');
    expect(partOfSpeechLabel('WEIRD_KIND')).toBe('weird kind');
    expect(partOfSpeechLabel(null)).toBeNull();
  });
});
