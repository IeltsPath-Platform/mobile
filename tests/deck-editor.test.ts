import { describe, expect, it, vi } from 'vitest';

import { appendImported, parseBulkCards } from '@/src/features/flashcards/deck-editor/bulk-parse';
import { importSensesToDeck, sensesOfWords } from '@/src/features/flashcards/deck-editor/dictionary-import';
import { emptyRow, planSave, rowFromCard, swapRows, validateRows, type EditorRow } from '@/src/features/flashcards/deck-editor/editor-rows';
import { executeSavePlan, type SaveApi } from '@/src/features/flashcards/deck-editor/execute-save';
import type { Flashcard, VocabularyItem } from '@/src/features/vocab/api';

const card = (id: string, front: string, back: string): Flashcard => ({
  id, userId: 'u', front, back, sourceType: 'MANUAL', vocabularySenseId: null, sourceReferenceId: null, highlightedText: null,
  status: 'ACTIVE', createdAt: '', updatedAt: '', leitnerBox: 1, nextReviewAt: null, lastReviewedAt: null, reviewCount: 0,
  ipa: null, exampleSentence: null, pronunciationAudioReference: null, imageKey: null, imageUrl: null,
});
const row = (front: string, back: string): EditorRow => ({ ...emptyRow(), front, back });

describe('validateRows', () => {
  it('skips blank rows, flags half-filled rows and requires a title and two cards', () => {
    expect(validateRows('', [row('a', 'b'), row('c', 'd')]).formError).toMatch(/tên bộ thẻ/);
    expect(validateRows('Deck', [row('a', 'b'), emptyRow()]).formError).toMatch(/ít nhất 2/);
    const half = row('a', '');
    const result = validateRows('Deck', [row('x', 'y'), half, row('c', 'd')]);
    expect(result.rowErrors[half.rowId]).toMatch(/định nghĩa/);
    expect(result.formError).toMatch(/thiếu/);
    const ok = validateRows('Deck', [row('a', 'b'), emptyRow(), row('c', 'd')]);
    expect(ok.formError).toBe('');
    expect(ok.filled).toHaveLength(2);
  });

  it('does not silently drop an existing card whose text was cleared', () => {
    const cleared = { ...rowFromCard(card('a', 'one', 'một'), 0), front: '', back: '' };
    expect(validateRows('Deck', [cleared, row('c', 'd')]).rowErrors[cleared.rowId]).toMatch(/thuật ngữ/);
  });
});

describe('swapRows', () => {
  it('swaps term and definition of every row', () => {
    const swapped = swapRows([row('a', 'b')]);
    expect([swapped[0].front, swapped[0].back]).toEqual(['b', 'a']);
  });
});

describe('parseBulkCards', () => {
  it('reads tab, dash, colon and equals separators and ignores bad lines', () => {
    const text = 'pollution - ô nhiễm\ndeforestation\tnạn phá rừng\nrenewable: có thể tái tạo\nx = y\r\njust-a-word\n\n- \n';
    expect(parseBulkCards(text)).toEqual([
      { front: 'pollution', back: 'ô nhiễm' },
      { front: 'deforestation', back: 'nạn phá rừng' },
      { front: 'renewable', back: 'có thể tái tạo' },
      { front: 'x', back: 'y' },
    ]);
  });

  it('appends after filled rows and drops untouched empty rows', () => {
    const rows = appendImported([row('a', 'b'), emptyRow(), emptyRow()], [{ front: 'c', back: 'd' }]);
    expect(rows.map((item) => item.front)).toEqual(['a', 'c']);
  });
});

describe('planSave', () => {
  it('creates new rows, updates edited cards, re-links moved cards and removes dropped ones', () => {
    const a = card('a', 'one', 'một'), b = card('b', 'two', 'hai'), c = card('c', 'three', 'ba');
    const rowB = { ...rowFromCard(b, 1), back: 'hai (2)' };
    const rowA = rowFromCard(a, 0);
    const fresh = row('four', 'bốn');
    const plan = planSave([rowB, rowA, fresh], [a, b, c]);
    expect(plan.create.map((item) => item.index)).toEqual([2]);
    expect(plan.update.map((item) => item.card.id)).toEqual(['b']);
    expect(plan.reorder.map((item) => [item.card.id, item.index])).toEqual([['a', 1]]);
    expect(plan.remove.map((item) => item.id)).toEqual(['c']);
  });

  it('plans nothing for an unchanged deck and links cards that lost their deck link', () => {
    const a = card('a', 'one', 'một');
    expect(planSave([rowFromCard(a, 0)], [a])).toEqual({ create: [], update: [], reorder: [], attach: [], remove: [] });
    expect(planSave([{ ...rowFromCard(a, 0), originalIndex: undefined }], [a]).attach).toHaveLength(1);
  });

  it('does not reorder cards when a middle card is deleted or cards are appended', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => card(id, id, id));
    const all = [a, b, c, d];
    const rows = all.map((item, index) => rowFromCard(item, index));
    const withoutB = planSave([rows[0], rows[2], rows[3]], all);
    expect(withoutB.reorder).toEqual([]);
    expect(withoutB.remove.map((item) => item.id)).toEqual(['b']);
    const appended = planSave([...rows, row('e', 'e')], all);
    expect(appended.reorder).toEqual([]);
    expect(appended.create).toHaveLength(1);
  });

  it('reorders only the card that moved', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => card(id, id, id));
    const rows = [a, b, c, d].map((item, index) => rowFromCard(item, index));
    const plan = planSave([rows[1], rows[2], rows[3], rows[0]], [a, b, c, d]);
    expect(plan.reorder.map((item) => [item.card.id, item.index])).toEqual([['a', 3]]);
  });
});

describe('executeSavePlan', () => {
  const makeApi = (overrides: Partial<SaveApi> = {}): SaveApi => ({
    createCard: vi.fn(async (draft) => card(`new-${draft.front}`, draft.front, draft.back)),
    updateCard: vi.fn(async (existing, draft) => ({ ...existing, ...draft, imageKey: draft.imageKey ?? null })),
    addDeckItem: vi.fn(async () => undefined),
    removeDeckItem: vi.fn(async () => undefined),
    ...overrides,
  });

  it('retry after a failed link does not create the card twice', async () => {
    const a = card('a', 'one', 'một');
    const fresh = row('two', 'hai');
    const rows = [rowFromCard(a, 0), fresh];
    const addDeckItem = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined);
    const api = makeApi({ addDeckItem });
    const first = await executeSavePlan(api, 'd', planSave(rows, [a]), rows, [a]);
    expect(first.failed).toBe(1);
    expect(api.createCard).toHaveBeenCalledTimes(1);

    const second = await executeSavePlan(api, 'd', planSave(first.rows, first.original), first.rows, first.original);
    expect(second.failed).toBe(0);
    expect(api.createCard).toHaveBeenCalledTimes(1);
    expect(addDeckItem).toHaveBeenLastCalledWith('d', 'new-two', 1);
    expect(planSave(second.rows, second.original)).toEqual({ create: [], update: [], reorder: [], attach: [], remove: [] });
  });

  it('keeps successful operations and reports failed ones, retrying only those', async () => {
    const a = card('a', 'one', 'một'), b = card('b', 'two', 'hai');
    const rows = [{ ...rowFromCard(a, 0), back: 'mot' }, rowFromCard(b, 1)];
    const removeDeckItem = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(undefined);
    const api = makeApi({ removeDeckItem });
    const plan = planSave([rows[0]], [a, b]);
    const first = await executeSavePlan(api, 'd', plan, [rows[0]], [a, b]);
    expect(first.failed).toBe(1);
    expect(first.original.map((item) => item.id).sort()).toEqual(['a', 'b']);
    const retryPlan = planSave([first.rows[0]], first.original);
    expect(retryPlan.update).toHaveLength(0);
    expect(retryPlan.remove.map((item) => item.id)).toEqual(['b']);
  });

  it('a reorder that loses the link is re-attached on retry without a second remove', async () => {
    const a = card('a', 'one', 'một'), b = card('b', 'two', 'hai');
    const rows = [rowFromCard(b, 1), rowFromCard(a, 0)];
    const addDeckItem = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(undefined);
    const api = makeApi({ addDeckItem });
    const first = await executeSavePlan(api, 'd', planSave(rows, [a, b]), rows, [a, b]);
    expect(first.failed).toBe(1);
    const retry = planSave(first.rows, first.original);
    expect(retry.attach).toHaveLength(1);
    expect(retry.reorder).toHaveLength(0);
  });
});

describe('dictionary import', () => {
  const word = (lemma: string, ids: string[]): VocabularyItem => ({
    id: lemma, lemma, normalizedLemma: lemma, ipa: null, pronunciationAudioReference: null, status: 'ACTIVE',
    senses: ids.map((id) => ({ id, vocabularyItemId: lemma, partOfSpeech: null, englishDefinition: 'def', vietnameseMeaning: id === 's2' ? null : 'nghĩa', exampleSentence: null, imageUrl: null, sortOrder: 0, status: 'ACTIVE' })),
  });

  it('flattens senses and falls back to the English definition', () => {
    const senses = sensesOfWords([word('a', ['s1', 's2'])]);
    expect(senses.map((sense) => sense.meaning)).toEqual(['nghĩa', 'def']);
  });

  it('counts a word already in the deck as added and lists real failures', async () => {
    const conflict = Object.assign(new Error('dup'), { status: 409 });
    const api = {
      saveEntry: vi.fn(async (id: string) => ({ flashcardId: `f-${id}` })),
      addDeckItem: vi.fn(async (_deck: string, id: string) => {
        if (id === 'f-s1') throw conflict;
        if (id === 'f-s2') throw new Error('down');
      }),
    };
    const senses = sensesOfWords([word('a', ['s1', 's2', 's3'])]);
    const outcome = await importSensesToDeck(api, 'd', senses);
    expect(outcome.added).toBe(2);
    expect(outcome.failed.map((sense) => sense.senseId)).toEqual(['s2']);
  });
});
