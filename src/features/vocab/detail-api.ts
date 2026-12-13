import { z } from 'zod';

import { apiRequest } from '@/src/lib/api-client';

/** Keeps the entries that match and drops malformed ones, so one bad row never blanks the screen. */
function lenientArray<T extends z.ZodType>(schema: T) {
  return z
    .array(z.unknown())
    .nullish()
    .transform((values): z.output<T>[] =>
      (values ?? []).flatMap((value) => {
        const parsed = schema.safeParse(value);
        return parsed.success ? [parsed.data as z.output<T>] : [];
      }),
    );
}

const text = z.string().nullish();
const id = z.string().nullish();

const collocationSchema = z.object({
  id, phrase: z.string(), meaningVi: text, meaning: text, example: text, relatedItemId: id,
});
const relationSchema = z.object({
  id, relatedLemma: text, word: text, relatedItemId: id, kind: text, relation: text,
});
const mistakeSchema = z.object({
  id, wrongUsage: text, mistake: text, correctUsage: text, correction: text, explanation: text,
});
const exampleSchema = z.object({
  id, sentence: z.string(), translationVi: text, translation: text, audio: text,
});

const senseSchema = z.object({
  id: z.string(),
  partOfSpeech: text,
  englishDefinition: text,
  vietnameseMeaning: text,
  exampleSentence: text,
  exampleTranslation: text,
  cefrLevel: text,
  register: text,
  grammarNote: text,
  usageNote: text,
  collocations: lenientArray(collocationSchema),
  synonyms: lenientArray(relationSchema),
  antonyms: lenientArray(relationSchema),
  commonMistakes: lenientArray(mistakeSchema),
  examples: lenientArray(exampleSchema),
});

const itemSchema = z.object({
  id: z.string(),
  lemma: z.string(),
  ipa: text,
  ipaUk: text,
  ipaUs: text,
  pronunciationAudioReference: text,
  audioUkReference: text,
  audioUsReference: text,
  frequencyRank: z.number().nullish(),
  cefrLevel: text,
  academicWordList: z.boolean().nullish(),
  senses: lenientArray(senseSchema),
  // Item-level lists: the web client reads these; the library service nests the same data under each sense.
  collocations: lenientArray(collocationSchema),
  thesaurus: lenientArray(relationSchema),
  commonMistakes: lenientArray(mistakeSchema),
  examples: lenientArray(exampleSchema),
});

export type WordSense = {
  id: string;
  partOfSpeech: string | null;
  englishDefinition: string | null;
  vietnameseMeaning: string | null;
  exampleSentence: string | null;
  exampleTranslation: string | null;
  cefrLevel: string | null;
  register: string | null;
  grammarNote: string | null;
  usageNote: string | null;
};
export type WordCollocation = { key: string; phrase: string; meaning: string | null; example: string | null };
export type WordRelation = { key: string; word: string; relation: 'SYNONYM' | 'ANTONYM'; relatedItemId: string | null };
export type WordMistake = { key: string; wrong: string; correct: string; explanation: string | null };
export type WordExample = { key: string; sentence: string; translation: string | null; audio: string | null };
export type WordDetail = {
  id: string;
  lemma: string;
  ipa: string | null;
  ipaUk: string | null;
  ipaUs: string | null;
  audio: string | null;
  audioUk: string | null;
  audioUs: string | null;
  frequencyRank: number | null;
  academicWordList: boolean | null;
  cefrLevel: string | null;
  partOfSpeech: string | null;
  senses: WordSense[];
  collocations: WordCollocation[];
  thesaurus: WordRelation[];
  mistakes: WordMistake[];
  examples: WordExample[];
};

const clean = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

/** Adds rows whose key was not seen yet, so data that arrives twice (item level and sense level) shows once. */
function uniqueBy<T extends { key: string }>(rows: T[]) {
  const seen = new Set<string>();
  return rows.filter((row) => (seen.has(row.key) ? false : (seen.add(row.key), true)));
}

export function parseWordDetail(raw: unknown): WordDetail {
  const item = itemSchema.parse(raw);
  const senses: WordSense[] = item.senses.map((sense) => ({
    id: sense.id,
    partOfSpeech: clean(sense.partOfSpeech),
    englishDefinition: clean(sense.englishDefinition),
    vietnameseMeaning: clean(sense.vietnameseMeaning),
    exampleSentence: clean(sense.exampleSentence),
    exampleTranslation: clean(sense.exampleTranslation),
    cefrLevel: clean(sense.cefrLevel),
    register: clean(sense.register),
    grammarNote: clean(sense.grammarNote),
    usageNote: clean(sense.usageNote),
  }));

  const collocations = uniqueBy([...item.collocations, ...item.senses.flatMap((sense) => sense.collocations)].flatMap((row, index) => {
    const phrase = clean(row.phrase);
    return phrase ? [{ key: row.id ?? `col-${phrase}-${index}`, phrase, meaning: clean(row.meaningVi ?? row.meaning), example: clean(row.example) }] : [];
  }));

  const toRelation = (kind: WordRelation['relation']) => (row: z.output<typeof relationSchema>, index: number): WordRelation[] => {
    const word = clean(row.relatedLemma ?? row.word);
    return word ? [{ key: row.id ?? `${kind}-${word}-${index}`, word, relation: kind, relatedItemId: clean(row.relatedItemId) }] : [];
  };
  const thesaurus = uniqueBy([
    ...item.thesaurus.flatMap((row, index) => toRelation(String(row.relation ?? row.kind).toUpperCase() === 'ANTONYM' ? 'ANTONYM' : 'SYNONYM')(row, index)),
    ...item.senses.flatMap((sense) => sense.synonyms.flatMap(toRelation('SYNONYM'))),
    ...item.senses.flatMap((sense) => sense.antonyms.flatMap(toRelation('ANTONYM'))),
  ]);

  const mistakes = uniqueBy([...item.commonMistakes, ...item.senses.flatMap((sense) => sense.commonMistakes)].flatMap((row, index) => {
    const wrong = clean(row.wrongUsage ?? row.mistake);
    const correct = clean(row.correctUsage ?? row.correction);
    return wrong && correct ? [{ key: row.id ?? `mis-${wrong}-${index}`, wrong, correct, explanation: clean(row.explanation) }] : [];
  }));

  const examples = uniqueBy([...item.examples, ...item.senses.flatMap((sense) => sense.examples)].flatMap((row, index) => {
    const sentence = clean(row.sentence);
    return sentence ? [{ key: row.id ?? `ex-${sentence}-${index}`, sentence, translation: clean(row.translationVi ?? row.translation), audio: clean(row.audio) }] : [];
  }));

  return {
    id: item.id,
    lemma: item.lemma,
    ipa: clean(item.ipa),
    ipaUk: clean(item.ipaUk),
    ipaUs: clean(item.ipaUs),
    audio: clean(item.pronunciationAudioReference),
    audioUk: clean(item.audioUkReference),
    audioUs: clean(item.audioUsReference),
    frequencyRank: item.frequencyRank ?? null,
    academicWordList: item.academicWordList ?? null,
    cefrLevel: clean(item.cefrLevel) ?? senses.find((sense) => sense.cefrLevel)?.cefrLevel ?? null,
    partOfSpeech: senses.find((sense) => sense.partOfSpeech)?.partOfSpeech ?? null,
    senses,
    collocations,
    thesaurus,
    mistakes,
    examples,
  };
}

export const wordDetailQueryKey = (id: string) => ['vocabulary', 'detail', id] as const;

export const wordDetailApi = {
  /** Public endpoint: the full entry of one vocabulary item. */
  get: async (id: string, signal?: AbortSignal) =>
    parseWordDetail(await apiRequest<unknown>(`/api/content/vocabulary/${encodeURIComponent(id)}`, { auth: false, signal })),
};
