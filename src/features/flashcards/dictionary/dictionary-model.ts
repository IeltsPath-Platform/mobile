import { z } from 'zod';

export type DictionaryDirection = 'EN' | 'VI';

export const RECENT_SEARCH_LIMIT = 8;
export const CATALOG_PAGE_SIZE = 10;
export const MAX_SENSES_PER_WORD = 2;
export const EXAMPLE_SEARCH = 'environment';

/** Vietnamese letters that English never uses: any of them means the learner is typing Vietnamese. */
const VIETNAMESE_MARKS = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

export function hasVietnameseDiacritics(text: string): boolean {
  return VIETNAMESE_MARKS.test(text.normalize('NFC'));
}

/** The direction to search in: accents force Vietnamese, otherwise the learner's own choice stays. */
export function resolveDirection(text: string, chosen: DictionaryDirection): DictionaryDirection {
  return hasVietnameseDiacritics(text) ? 'VI' : chosen;
}

/** Puts the newest search first, drops case-insensitive duplicates and keeps at most `limit` entries. */
export function addRecentSearch(list: readonly string[], term: string, limit = RECENT_SEARCH_LIMIT): string[] {
  const clean = term.trim().replace(/\s+/g, ' ');
  if (!clean) return [...list].slice(0, limit);
  const key = clean.toLocaleLowerCase();
  return [clean, ...list.filter((item) => item.toLocaleLowerCase() !== key)].slice(0, limit);
}

/** Reads the stored list defensively: anything that is not an array of strings is dropped. */
export function parseRecentSearches(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .reduce<string[]>((list, item) => (list.length >= RECENT_SEARCH_LIMIT ? list : [...list, item]), []);
  } catch {
    return [];
  }
}

export type DictionarySense = {
  id: string;
  partOfSpeech: string | null;
  vietnameseMeaning: string | null;
  englishDefinition: string | null;
  exampleSentence: string | null;
  cefrLevel: string | null;
};

/** A dictionary word with its senses. Audio URLs are the recorded pronunciations from the catalog, when present. */
export type DictionaryWord = {
  id: string;
  lemma: string;
  ipa: string | null;
  academic: boolean;
  audioUrl: string | null;
  senses: DictionarySense[];
};

/** One loaded page of the catalog. `hasMore` tells whether a following page exists. */
export type DictionaryPage = {
  items: DictionaryWord[];
  page: number;
  size: number;
  total: number;
  hasMore: boolean;
};

const text = z.string().nullish().transform((value) => value ?? null);
const flag = z.boolean().nullish().transform((value) => value ?? false);

const senseSchema = z.object({
  id: z.string(),
  partOfSpeech: text,
  vietnameseMeaning: text,
  englishDefinition: text,
  exampleSentence: text,
  cefrLevel: text,
});

const wordSchema = z.object({
  id: z.string(),
  lemma: z.string(),
  ipa: text,
  academicWordList: flag,
  pronunciationAudioReference: text,
  audioUkReference: text,
  audioUsReference: text,
  senses: z.array(senseSchema).nullish().transform((value) => value ?? []),
});

/** `GET /api/content/vocabulary?q=&lang=&page=&size=` page. Fields the app does not show are ignored. */
export const catalogPageSchema = z.object({
  items: z.array(wordSchema),
  page: z.number().nullish(),
  size: z.number().nullish(),
  total: z.number().nullish(),
});

/** True when a page after `page` exists: pages are zero-based and `size` items long. */
export function catalogHasMore(page: number, size: number, total: number): boolean {
  return size > 0 && (page + 1) * size < total;
}

export function parseCatalogPage(payload: unknown): DictionaryPage {
  const parsed = catalogPageSchema.parse(payload);
  const page = parsed.page ?? 0;
  const size = parsed.size ?? CATALOG_PAGE_SIZE;
  const total = parsed.total ?? parsed.items.length;
  const items: DictionaryWord[] = parsed.items.map((word) => ({
    id: word.id,
    lemma: word.lemma,
    ipa: word.ipa,
    academic: word.academicWordList,
    audioUrl: word.pronunciationAudioReference ?? word.audioUsReference ?? word.audioUkReference,
    senses: word.senses,
  }));
  return { items, page, size, total, hasMore: catalogHasMore(page, size, total) };
}

/** Shape of an entry from the English lemma search, which has no CEFR level, AWL flag or audio. */
export type LemmaSearchItem = {
  id: string;
  lemma: string;
  ipa: string | null;
  senses: {
    id: string;
    partOfSpeech: string | null;
    vietnameseMeaning: string | null;
    englishDefinition: string | null;
    exampleSentence: string | null;
  }[];
};

/** Adapts the lemma search (fallback only) to the catalog shape; it returns a single, complete page. */
export function fromLemmaSearch(items: readonly LemmaSearchItem[]): DictionaryPage {
  const words: DictionaryWord[] = items.map((item) => ({
    id: item.id,
    lemma: item.lemma,
    ipa: item.ipa,
    academic: false,
    audioUrl: null,
    senses: item.senses.map((sense) => ({ ...sense, cefrLevel: null })),
  }));
  return { items: words, page: 0, size: words.length, total: words.length, hasMore: false };
}

/** Part of speech and CEFR level shown on a word card: the first sense carries them, as on the web. */
export function wordTags(word: DictionaryWord): { partOfSpeech: string | null; cefrLevel: string | null } {
  const first = word.senses[0];
  return { partOfSpeech: first?.partOfSpeech ?? null, cefrLevel: first?.cefrLevel ?? null };
}

/** Senses shown on a card and how many more the word has. */
export function visibleSenses(word: DictionaryWord, perWord = MAX_SENSES_PER_WORD): { shown: DictionarySense[]; more: number } {
  const shown = word.senses.slice(0, perWord);
  return { shown, more: word.senses.length - shown.length };
}

/** Splits text around the first case-insensitive match of `keyword`, for bolding the typed part of a lemma. */
export function splitByKeyword(text: string, keyword: string): { text: string; match: boolean }[] {
  const needle = keyword.trim().toLocaleLowerCase();
  const index = needle ? text.toLocaleLowerCase().indexOf(needle) : -1;
  if (index < 0) return [{ text, match: false }];
  const end = index + needle.length;
  return [
    ...(index > 0 ? [{ text: text.slice(0, index), match: false }] : []),
    { text: text.slice(index, end), match: true },
    ...(end < text.length ? [{ text: text.slice(end), match: false }] : []),
  ];
}
