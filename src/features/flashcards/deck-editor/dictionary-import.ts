import type { VocabularyItem } from '@/src/features/vocab/api';
import { runLimited } from './run-limited';

/** One dictionary meaning picked to become a flashcard. */
export type PickedSense = { senseId: string; lemma: string; ipa: string | null; meaning: string; definition: string };

export type ImportOutcome = { added: number; failed: PickedSense[] };

export type ImportApi = {
  saveEntry: (senseId: string) => Promise<{ flashcardId: string }>;
  addDeckItem: (deckId: string, flashcardId: string) => Promise<void>;
};

/** Every usable meaning of the searched words, flattened for the picker. */
export function sensesOfWords(words: readonly VocabularyItem[]): PickedSense[] {
  return words.flatMap((word) => word.senses
    .map((sense) => ({
      senseId: sense.id, lemma: word.lemma, ipa: word.ipa,
      meaning: sense.vietnameseMeaning || sense.englishDefinition || '',
      definition: sense.englishDefinition || '',
    })));
}

const isConflict = (reason: unknown) => typeof reason === 'object' && reason !== null && (reason as { status?: unknown }).status === 409;

/**
 * Adds dictionary meanings to a deck. Each meaning goes through the notebook endpoint, which returns the learner's
 * one card for that meaning (creating it the first time), so a saved word is reused instead of duplicated and keeps
 * its review history; that card is then linked to the deck. A word already in the deck counts as added.
 */
export async function importSensesToDeck(
  api: ImportApi,
  deckId: string,
  senses: readonly PickedSense[],
  onProgress?: (done: number) => void,
): Promise<ImportOutcome> {
  let done = 0;
  const failed: PickedSense[] = [];
  await runLimited(senses, 4, async (sense) => {
    try {
      const entry = await api.saveEntry(sense.senseId);
      try {
        await api.addDeckItem(deckId, entry.flashcardId);
      } catch (reason) {
        if (!isConflict(reason)) throw reason;
      }
    } catch {
      failed.push(sense);
    } finally {
      done += 1;
      onProgress?.(done);
    }
  });
  return { added: senses.length - failed.length, failed };
}
