import { describe, expect, it, vi } from 'vitest';

// The hook only keeps a ref and a callback; outside a component they behave as plain values.
vi.mock('react', () => ({
  useRef: <T,>(value: T) => ({ current: value }),
  useCallback: <T,>(callback: T) => callback,
}));

import { useSingleFlight } from '@/src/lib/use-single-flight';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

describe('one task at a time (double tap guard)', () => {
  it('ignores a second tap while the first request is still running', async () => {
    const run = useSingleFlight();
    const pending = deferred();
    const task = vi.fn(() => pending.promise);

    const first = run(task);
    await run(task);
    expect(task).toHaveBeenCalledTimes(1);

    pending.resolve();
    await first;
  });

  it('accepts the next tap once the request has finished', async () => {
    const run = useSingleFlight();
    const task = vi.fn(async () => undefined);

    await run(task);
    await run(task);
    expect(task).toHaveBeenCalledTimes(2);
  });

  it('accepts the next tap after the request failed, and passes the error on', async () => {
    const run = useSingleFlight();
    const pending = deferred();
    const failing = run(() => pending.promise);

    pending.reject(new Error('Mất kết nối'));
    await expect(failing).rejects.toThrow('Mất kết nối');

    const retry = vi.fn(async () => undefined);
    await run(retry);
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
