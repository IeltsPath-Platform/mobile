import { describe, expect, it } from 'vitest';
import {
  addRecentSearch,
  dictionaryRowModel,
  catalogHasMore,
  fromLemmaSearch,
  hasVietnameseDiacritics,
  parseCatalogPage,
  parseRecentSearches,
  resolveDirection,
  splitByKeyword,
  visibleSenses,
  wordTags,
} from '@/src/features/flashcards/dictionary/dictionary-model';

describe('dictionary direction', () => {
  it('detects Vietnamese diacritics', () => {
    expect(hasVietnameseDiacritics('môi trường')).toBe(true);
    expect(hasVietnameseDiacritics('đất')).toBe(true);
    expect(hasVietnameseDiacritics('ĐẤT')).toBe(true);
    expect(hasVietnameseDiacritics('environment')).toBe(false);
    expect(hasVietnameseDiacritics('moi truong')).toBe(false);
  });
  it('detects decomposed (NFD) accents', () => {
    expect(hasVietnameseDiacritics('môi')).toBe(true);
  });
  it('forces VI on accents and otherwise keeps the choice', () => {
    expect(resolveDirection('môi trường', 'EN')).toBe('VI');
    expect(resolveDirection('achieve', 'EN')).toBe('EN');
    expect(resolveDirection('moi truong', 'VI')).toBe('VI');
  });
});

describe('recent searches', () => {
  it('puts newest first and drops case-insensitive duplicates', () => {
    expect(addRecentSearch(['a', 'Env', 'b'], ' env ')).toEqual(['env', 'a', 'b']);
  });
  it('limits to 8 and ignores blank terms', () => {
    const list = Array.from({ length: 8 }, (_, i) => `w${i}`);
    expect(addRecentSearch(list, 'new')).toHaveLength(8);
    expect(addRecentSearch(list, 'new')[0]).toBe('new');
    expect(addRecentSearch(list, '  ')).toEqual(list);
  });
  it('parses stored data defensively', () => {
    expect(parseRecentSearches(null)).toEqual([]);
    expect(parseRecentSearches('not json')).toEqual([]);
    expect(parseRecentSearches('{"a":1}')).toEqual([]);
    expect(parseRecentSearches('["a",1,"",null,"b"]')).toEqual(['a', 'b']);
  });
});

describe('catalog pagination', () => {
  it('has more pages only while shown pages are short of the total', () => {
    expect(catalogHasMore(0, 10, 25)).toBe(true);
    expect(catalogHasMore(1, 10, 25)).toBe(true);
    expect(catalogHasMore(2, 10, 25)).toBe(false);
    expect(catalogHasMore(0, 10, 10)).toBe(false);
    expect(catalogHasMore(0, 10, 0)).toBe(false);
    expect(catalogHasMore(0, 0, 5)).toBe(false);
  });
});

describe('catalog response', () => {
  const enPage = {
    items: [
      {
        id: 'e1',
        lemma: 'achieve',
        ipa: '/əˈtʃiːv/',
        academicWordList: true,
        pronunciationAudioReference: 'https://cdn.example/achieve.mp3',
        audioUkReference: null,
        audioUsReference: 'https://cdn.example/achieve-us.mp3',
        senses: [
          { id: 's1', partOfSpeech: 'VERB', vietnameseMeaning: 'đạt được', englishDefinition: 'to succeed', exampleSentence: null, cefrLevel: 'B1' },
          { id: 's2', partOfSpeech: 'VERB', vietnameseMeaning: 'hoàn thành' },
          { id: 's3', partOfSpeech: 'VERB', vietnameseMeaning: 'giành được' },
        ],
      },
      { id: 'e2', lemma: 'achievement', academicWordList: null, senses: null },
    ],
    page: 0,
    size: 10,
    total: 12,
  };

  it('parses EN items with POS, CEFR, AWL flag and audio', () => {
    const page = parseCatalogPage(enPage);
    const [achieve, achievement] = page.items;
    expect(achieve).toMatchObject({ id: 'e1', academic: true, audioUrl: 'https://cdn.example/achieve.mp3' });
    expect(wordTags(achieve)).toEqual({ partOfSpeech: 'VERB', cefrLevel: 'B1' });
    expect(achievement).toMatchObject({ academic: false, audioUrl: null, ipa: null, senses: [] });
  });

  it('falls back to the US or UK recording when no main reference is set', () => {
    const page = parseCatalogPage({
      items: [{ id: 'x', lemma: 'tomato', pronunciationAudioReference: null, audioUkReference: null, audioUsReference: 'https://cdn.example/us.mp3', senses: [] }],
      page: 0, size: 10, total: 1,
    });
    expect(page.items[0].audioUrl).toBe('https://cdn.example/us.mp3');
  });

  it('computes total and hasMore from the page envelope', () => {
    expect(parseCatalogPage(enPage)).toMatchObject({ page: 0, size: 10, total: 12, hasMore: true });
    expect(parseCatalogPage({ ...enPage, page: 1, total: 12 })).toMatchObject({ page: 1, hasMore: false });
  });

  it('defaults a payload without the envelope to a single complete page', () => {
    expect(parseCatalogPage({ items: [{ id: 'a', lemma: 'a' }] })).toMatchObject({ page: 0, total: 1, hasMore: false });
  });

  it('rejects a malformed payload', () => {
    expect(() => parseCatalogPage({ items: [{ lemma: 'x' }] })).toThrow();
    expect(() => parseCatalogPage(null)).toThrow();
  });

  it('shows at most 2 senses per word and reports the rest', () => {
    const [achieve, achievement] = parseCatalogPage(enPage).items;
    const shown = visibleSenses(achieve);
    expect(shown.shown.map((sense) => sense.id)).toEqual(['s1', 's2']);
    expect(shown.more).toBe(1);
    expect(visibleSenses(achievement)).toEqual({ shown: [], more: 0 });
  });

  it('adapts English lemma search items as a single complete page', () => {
    const page = fromLemmaSearch([{ id: 'i', lemma: 'a', ipa: null, senses: [{ id: 's', partOfSpeech: null, vietnameseMeaning: 'm', englishDefinition: null, exampleSentence: null }] }]);
    expect(page).toMatchObject({ total: 1, hasMore: false, items: [{ id: 'i', academic: false, audioUrl: null }] });
    expect(page.items[0].senses[0].cefrLevel).toBeNull();
  });
});

describe('keyword highlight', () => {
  it('bolds the first case-insensitive match', () => {
    expect(splitByKeyword('Achieve', 'achi')).toEqual([
      { text: 'Achi', match: true },
      { text: 'eve', match: false },
    ]);
    expect(splitByKeyword('achieve', 'eve')).toEqual([
      { text: 'achi', match: false },
      { text: 'eve', match: true },
    ]);
  });
  it('returns the whole text when nothing matches or the keyword is blank', () => {
    expect(splitByKeyword('achieve', 'xyz')).toEqual([{ text: 'achieve', match: false }]);
    expect(splitByKeyword('achieve', '  ')).toEqual([{ text: 'achieve', match: false }]);
  });
});

describe('dictionaryRowModel', () => {
  const sense = (id: string, vi: string | null, en: string | null = null) => ({
    id, partOfSpeech: 'NOUN', vietnameseMeaning: vi, englishDefinition: en, exampleSentence: null, cefrLevel: 'B1',
  });
  const word = (senses: ReturnType<typeof sense>[]) => ({ id: 'w', lemma: 'env', ipa: null, academic: true, audioUrl: null, senses });

  it('single sense saves directly', () => {
    const row = dictionaryRowModel(word([sense('a', 'môi trường')]));
    expect(row).toMatchObject({ mainMeaning: 'môi trường', extraSenses: 0, saveMode: 'single', allSaved: false, cefrLevel: 'B1', academic: true });
  });
  it('multi sense counts extras and asks which one', () => {
    const row = dictionaryRowModel(word([sense('a', 'x'), sense('b', 'y'), sense('c', 'z')]), ['a']);
    expect(row).toMatchObject({ extraSenses: 2, saveMode: 'multi', allSaved: false });
    expect(dictionaryRowModel(word([sense('a', 'x'), sense('b', 'y')]), ['a', 'b']).allSaved).toBe(true);
  });
  it('falls back to the English definition and handles no senses', () => {
    expect(dictionaryRowModel(word([sense('a', ' ', 'the world')])).mainMeaning).toBe('the world');
    expect(dictionaryRowModel(word([]))).toMatchObject({ saveMode: 'none', mainMeaning: null, allSaved: false });
  });
});
