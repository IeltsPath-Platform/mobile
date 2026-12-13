import type { Flashcard, FlashcardContentDraft, FlashcardDraft } from '@/src/features/vocab/api';
import { toDraft, type EditorRow, type SavePlan } from './editor-rows';
import { runLimited } from './run-limited';

export type SaveApi = {
  createCard: (draft: FlashcardDraft) => Promise<Flashcard>;
  updateCard: (card: Flashcard, draft: FlashcardContentDraft) => Promise<Flashcard>;
  addDeckItem: (deckId: string, flashcardId: string, sortOrder?: number) => Promise<void>;
  removeDeckItem: (deckId: string, flashcardId: string) => Promise<void>;
};

export type SaveOutcome = {
  /** Rows after the save: every operation that succeeded is reflected, so a retry only sends what failed. */
  rows: EditorRow[];
  /** Cards still linked to the deck. */
  original: Flashcard[];
  failed: number;
  lastError: unknown;
};

const CONCURRENCY = 4;

/**
 * Applies a save plan. It never stops at the first failure: each operation records its result, so the caller
 * can keep the editor state, show how much was saved and retry without creating duplicate cards.
 */
export async function executeSavePlan(
  api: SaveApi,
  deckId: string,
  plan: SavePlan,
  rows: readonly EditorRow[],
  original: readonly Flashcard[],
  onStep?: (done: number) => void,
): Promise<SaveOutcome> {
  const patches = new Map<string, Partial<EditorRow>>();
  const unlinked = new Set<string>();
  let failed = 0;
  let lastError: unknown;
  let done = 0;
  const run = async (job: () => Promise<void>) => {
    try { await job(); } catch (reason) { failed += 1; lastError = reason; }
    done += 1;
    onStep?.(done);
  };

  await runLimited(plan.remove, CONCURRENCY, (card) => run(async () => {
    await api.removeDeckItem(deckId, card.id);
    unlinked.add(card.id);
  }));
  await runLimited(plan.update, CONCURRENCY, ({ row, card }) => run(async () => {
    const saved = await api.updateCard(card, toDraft(row));
    patches.set(row.rowId, { ...patches.get(row.rowId), card: saved });
  }));
  await runLimited(plan.reorder, CONCURRENCY, ({ row, card, index }) => run(async () => {
    await api.removeDeckItem(deckId, card.id);
    patches.set(row.rowId, { ...patches.get(row.rowId), originalIndex: undefined });
    await api.addDeckItem(deckId, card.id, index);
    patches.set(row.rowId, { ...patches.get(row.rowId), originalIndex: index });
  }));
  await runLimited(plan.attach, CONCURRENCY, ({ row, card, index }) => run(async () => {
    await api.addDeckItem(deckId, card.id, index);
    patches.set(row.rowId, { ...patches.get(row.rowId), originalIndex: index });
  }));
  await runLimited(plan.create, CONCURRENCY, ({ row, index }) => run(async () => {
    const card = await api.createCard({ sourceType: 'MANUAL', ...toDraft(row) });
    try {
      await api.addDeckItem(deckId, card.id, index);
    } catch (reason) {
      // Keep the new card so a retry only links it instead of creating a second copy.
      patches.set(row.rowId, { card, originalIndex: undefined });
      throw reason;
    }
    patches.set(row.rowId, { card, originalIndex: index });
  }));

  const nextRows = rows.map((row) => (patches.has(row.rowId) ? { ...row, ...patches.get(row.rowId) } : row));
  const linked = new Map(original.filter((card) => !unlinked.has(card.id)).map((card) => [card.id, card]));
  for (const row of nextRows) {
    if (!row.card) continue;
    if (row.originalIndex === undefined) linked.delete(row.card.id);
    else if (patches.has(row.rowId)) linked.set(row.card.id, row.card);
  }
  return { rows: nextRows, original: [...linked.values()], failed, lastError };
}
