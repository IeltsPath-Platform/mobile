export const NOTE_MAX_LENGTH = 300;
export const NOTE_AUTOSAVE_DELAY_MS = 800;
export const NOTE_SAVED_VISIBLE_MS = 2500;

export type NoteStatus = 'idle' | 'saving' | 'saved' | 'error';
export type NoteAction = 'create' | 'update' | 'delete' | 'skip';

export const clampNote = (text: string) => text.slice(0, NOTE_MAX_LENGTH);

/** Empty text removes the stored note; otherwise it updates the known note or creates the first one. */
export function noteAction(body: string, noteId: string | null): NoteAction {
  if (!body.trim()) return noteId ? 'delete' : 'skip';
  return noteId ? 'update' : 'create';
}

export const noteStatusLabel = (status: NoteStatus, length: number) => {
  if (status === 'saving') return 'Đang lưu...';
  if (status === 'saved') return 'Đã lưu';
  if (status === 'error') return 'Không lưu được';
  return `${length}/${NOTE_MAX_LENGTH}`;
};

type Timers = {
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

/**
 * Debounced autosave: only the latest text is saved after the user pauses, saves never overlap, and a
 * text typed during a save is saved right after it. `flush` saves immediately (screen closing).
 */
export function createNoteAutosaver({
  save,
  onStatus,
  delayMs = NOTE_AUTOSAVE_DELAY_MS,
  savedVisibleMs = NOTE_SAVED_VISIBLE_MS,
  timers = { setTimeout: (cb, ms) => setTimeout(cb, ms), clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>) },
}: {
  save: (body: string) => Promise<void>;
  onStatus: (status: NoteStatus) => void;
  delayMs?: number;
  savedVisibleMs?: number;
  timers?: Timers;
}) {
  let pending: string | null = null;
  let debounce: unknown = null;
  let resetStatus: unknown = null;
  let running = false;
  let disposed = false;

  const run = async () => {
    if (running || pending === null) return;
    running = true;
    // The loop outlives dispose so a text typed during the last save is still saved; dispose only silences status.
    while (pending !== null) {
      const body = pending;
      pending = null;
      if (!disposed) onStatus('saving');
      try {
        await save(body);
        if (pending === null && !disposed) {
          onStatus('saved');
          if (resetStatus !== null) timers.clearTimeout(resetStatus);
          resetStatus = timers.setTimeout(() => { resetStatus = null; if (!disposed) onStatus('idle'); }, savedVisibleMs);
        }
      } catch {
        // A newer text supersedes the failed one; otherwise the user sees the error and can edit to retry.
        if (!disposed && pending === null) onStatus('error');
      }
    }
    running = false;
  };

  return {
    change(body: string) {
      pending = body;
      if (resetStatus !== null) { timers.clearTimeout(resetStatus); resetStatus = null; }
      if (debounce !== null) timers.clearTimeout(debounce);
      debounce = timers.setTimeout(() => { debounce = null; void run(); }, delayMs);
    },
    flush() {
      if (debounce !== null) { timers.clearTimeout(debounce); debounce = null; }
      return run();
    },
    dispose() {
      if (debounce !== null) timers.clearTimeout(debounce);
      if (resetStatus !== null) timers.clearTimeout(resetStatus);
      debounce = null; resetStatus = null; disposed = true;
    },
  };
}

/**
 * Saves for the same key run one after another, and the note id they learn is remembered per key.
 * A remounted editor therefore never creates a second note while the first create is still in flight.
 */
export function createKeyedSaveQueue() {
  const tails = new Map<string, Promise<unknown>>();
  const ids = new Map<string, string | null>();
  return {
    knownId: (key: string): string | null | undefined => ids.get(key),
    adoptId(key: string, id: string | null) { if (!ids.has(key)) ids.set(key, id); },
    enqueue(key: string, task: (knownId: string | null) => Promise<string | null>): Promise<string | null> {
      const run = (tails.get(key) ?? Promise.resolve()).catch(() => undefined).then(async () => {
        const id = await task(ids.get(key) ?? null);
        ids.set(key, id);
        return id;
      });
      tails.set(key, run);
      void run.catch(() => undefined).then(() => { if (tails.get(key) === run) tails.delete(key); });
      return run;
    },
  };
}
