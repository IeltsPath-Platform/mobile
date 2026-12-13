import type { Flashcard, FlashcardContentDraft } from '@/src/features/vocab/api';

export const MIN_CARDS = 2;
export const TOPIC_SUGGESTIONS = ['Environment', 'Education', 'Technology', 'Health', 'Work & Career', 'Travel', 'Crime', 'Media'] as const;

/** One row of the deck editor; `card` is set for rows that already exist in the deck. */
export type EditorRow = {
  rowId: string;
  card?: Flashcard;
  /** Stored position in the deck; undefined when the card is known but no longer linked to the deck. */
  originalIndex?: number;
  front: string;
  back: string;
  example: string;
  imageKey: string | null;
};

let rowCounter = 0;
export const emptyRow = (): EditorRow => ({ rowId: `new-${++rowCounter}`, front: '', back: '', example: '', imageKey: null });

/** `position` is the card's place in the server's ordered item list (stored sort orders may be null or have gaps). */
export const rowFromCard = (card: Flashcard, position: number): EditorRow => ({
  rowId: card.id, card, originalIndex: position, front: card.front, back: card.back,
  example: card.exampleSentence ?? '', imageKey: card.imageKey ?? null,
});

export const isBlankRow = (row: EditorRow) => !row.front.trim() && !row.back.trim() && !row.example.trim() && !row.imageKey && !row.card;

export const toDraft = (row: EditorRow): FlashcardContentDraft => ({
  front: row.front.trim(), back: row.back.trim(), exampleSentence: row.example.trim() || null, imageKey: row.imageKey,
});

export const swapRows = (rows: readonly EditorRow[]): EditorRow[] => rows.map((row) => ({ ...row, front: row.back, back: row.front }));

export type EditorValidation = { rowErrors: Record<string, string>; formError: string; filled: EditorRow[] };

/** Blank rows are skipped; a half-filled row is an error, as is a deck with fewer than two cards. */
export function validateRows(title: string, rows: readonly EditorRow[]): EditorValidation {
  const rowErrors: Record<string, string> = {};
  const filled: EditorRow[] = [];
  for (const row of rows) {
    if (!row.card && isBlankRow(row)) continue;
    if (!row.front.trim()) rowErrors[row.rowId] = 'Nhập thuật ngữ cho thẻ này.';
    else if (!row.back.trim()) rowErrors[row.rowId] = 'Nhập định nghĩa cho thẻ này.';
    else filled.push(row);
  }
  let formError = '';
  if (!title.trim()) formError = 'Nhập tên bộ thẻ để lưu.';
  else if (Object.keys(rowErrors).length) formError = 'Một số thẻ còn thiếu nội dung.';
  else if (filled.length < MIN_CARDS) formError = `Cần ít nhất ${MIN_CARDS} thẻ có đủ thuật ngữ và định nghĩa.`;
  return { rowErrors, formError, filled };
}

export type SavePlan = {
  create: { row: EditorRow; index: number }[];
  update: { row: EditorRow; card: Flashcard }[];
  /** Existing cards whose position changed: the deck link is re-created with the new sort order. */
  reorder: { row: EditorRow; card: Flashcard; index: number }[];
  /** Cards that exist but lost their deck link (an earlier save stopped half way): link again. */
  attach: { row: EditorRow; card: Flashcard; index: number }[];
  remove: Flashcard[];
};

const changed = (row: EditorRow, card: Flashcard) => {
  const draft = toDraft(row);
  return draft.front !== card.front || draft.back !== card.back
    || (draft.exampleSentence ?? null) !== (card.exampleSentence ?? null) || draft.imageKey !== (card.imageKey ?? null);
};

/** Row ids of the longest run of linked cards that kept their relative order; every other linked card moved. */
function unmovedRowIds(filled: readonly EditorRow[]): Set<string> {
  const linked = filled.filter((row) => row.card && row.originalIndex !== undefined);
  const length: number[] = [];
  const previous: number[] = [];
  let best = -1;
  linked.forEach((row, i) => {
    length[i] = 1;
    previous[i] = -1;
    for (let j = 0; j < i; j++) {
      if (linked[j].originalIndex! < row.originalIndex! && length[j] + 1 > length[i]) { length[i] = length[j] + 1; previous[i] = j; }
    }
    if (best < 0 || length[i] > length[best]) best = i;
  });
  const ids = new Set<string>();
  for (let i = best; i >= 0; i = previous[i]) ids.add(linked[i].rowId);
  return ids;
}

/** Diffs the edited rows against the cards linked to the deck so only real changes hit the API. */
export function planSave(filled: readonly EditorRow[], original: readonly Flashcard[]): SavePlan {
  const kept = new Set<string>();
  const plan: SavePlan = { create: [], update: [], reorder: [], attach: [], remove: [] };
  const unmoved = unmovedRowIds(filled);
  filled.forEach((row, index) => {
    if (!row.card) { plan.create.push({ row, index }); return; }
    kept.add(row.card.id);
    if (changed(row, row.card)) plan.update.push({ row, card: row.card });
    if (row.originalIndex === undefined) plan.attach.push({ row, card: row.card, index });
    else if (!unmoved.has(row.rowId)) plan.reorder.push({ row, card: row.card, index });
  });
  plan.remove = original.filter((card) => !kept.has(card.id));
  return plan;
}

export const planSize = (plan: SavePlan) => plan.create.length + plan.update.length + plan.reorder.length + plan.attach.length + plan.remove.length;
