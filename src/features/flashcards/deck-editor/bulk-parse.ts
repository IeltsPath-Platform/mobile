import { emptyRow, type EditorRow } from './editor-rows';

export type ParsedCard = { front: string; back: string };

/** Lines like "word - meaning", "word: meaning", "word = meaning" or "word<TAB>meaning". */
export function parseBulkCards(text: string): ParsedCard[] {
  return text.split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = line.match(/^(.+?)\s*(?:\t|\s-\s|:|=)\s*(.+)$/);
      return match ? { front: match[1].trim(), back: match[2].trim() } : null;
    })
    .filter((card): card is ParsedCard => card !== null && card.front.length > 0 && card.back.length > 0);
}

/** Appends parsed cards after the rows that hold content, dropping untouched empty rows. */
export function appendImported(rows: readonly EditorRow[], parsed: readonly ParsedCard[]): EditorRow[] {
  const kept = rows.filter((row) => row.card || row.front.trim() || row.back.trim() || row.example.trim() || row.imageKey);
  return [...kept, ...parsed.map((card) => ({ ...emptyRow(), ...card }))];
}
