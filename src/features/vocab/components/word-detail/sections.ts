import type { WordDetail } from '../../detail-api';

export type SectionId = 'senses' | 'collocations' | 'thesaurus' | 'mistakes' | 'examples';
export type SectionInfo = { id: SectionId; label: string; count: number };

const PART_OF_SPEECH: Record<string, string> = {
  NOUN: 'danh từ', VERB: 'động từ', ADJECTIVE: 'tính từ', ADVERB: 'trạng từ', PREPOSITION: 'giới từ',
  CONJUNCTION: 'liên từ', PRONOUN: 'đại từ', INTERJECTION: 'thán từ', DETERMINER: 'hạn định từ',
  IDIOM: 'thành ngữ', PHRASAL_VERB: 'cụm động từ',
};

export const partOfSpeechLabel = (value: string | null | undefined) =>
  value ? PART_OF_SPEECH[value.toUpperCase()] ?? value.toLowerCase().replace(/_/g, ' ') : null;

/** Only the sections that have data, in display order. */
export function availableSections(word: WordDetail): SectionInfo[] {
  const all: SectionInfo[] = [
    { id: 'senses', label: 'Nghĩa', count: word.senses.length },
    { id: 'collocations', label: 'Collocations', count: word.collocations.length },
    { id: 'thesaurus', label: 'Đồng / trái nghĩa', count: word.thesaurus.length },
    { id: 'mistakes', label: 'Lỗi thường gặp', count: word.mistakes.length },
    { id: 'examples', label: 'Ví dụ', count: word.examples.length },
  ];
  return all.filter((section) => section.count > 0);
}

/** Keeps the chosen section when it still exists, otherwise falls back to the first one. */
export const resolveSection = (sections: SectionInfo[], chosen: SectionId | null) =>
  sections.find((section) => section.id === chosen)?.id ?? sections[0]?.id ?? null;
