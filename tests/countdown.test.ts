import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Outside a component the external store is read once, and the subscription is kept so the test can drive it.
const store = vi.hoisted(() => ({ subscribe: null as null | ((notify: () => void) => () => void) }));
vi.mock('react', () => ({
  useCallback: <T,>(callback: T) => callback,
  useSyncExternalStore: (subscribe: (notify: () => void) => () => void, read: () => unknown) => {
    store.subscribe = subscribe;
    return read();
  },
}));

import { useCountdown } from '@/src/features/games/use-countdown';

const NOW = Date.parse('2026-12-12T10:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  store.subscribe = null;
});

afterEach(() => vi.useRealTimers());

describe('word countdown', () => {
  it('counts whole seconds left to the deadline, rounding a part of a second up', () => {
    expect(useCountdown('2026-12-12T10:03:00.000Z', 0)).toBe(180);
    expect(useCountdown('2026-12-12T10:00:00.200Z', 0)).toBe(1);
  });

  it('uses the server clock: a phone clock running 5 seconds slow still shows the server time left', () => {
    // offset = server time - phone time
    expect(useCountdown('2026-12-12T10:01:00.000Z', 5_000)).toBe(55);
    expect(useCountdown('2026-12-12T10:01:00.000Z', -5_000)).toBe(65);
  });

  it('stops at zero once the deadline has passed', () => {
    expect(useCountdown('2026-12-12T09:59:00.000Z', 0)).toBe(0);
  });

  it('shows nothing and starts no timer when there is no deadline', () => {
    expect(useCountdown(null, 0)).toBeNull();
    const notify = vi.fn();
    store.subscribe?.(notify);
    vi.advanceTimersByTime(1_000);
    expect(notify).not.toHaveBeenCalled();
  });

  it('ticks while there is a deadline and stops ticking when the screen unsubscribes', () => {
    useCountdown('2026-12-12T10:03:00.000Z', 0, 250);
    const notify = vi.fn();
    const unsubscribe = store.subscribe?.(notify);

    vi.advanceTimersByTime(1_000);
    expect(notify).toHaveBeenCalledTimes(4);
    unsubscribe?.();
    vi.advanceTimersByTime(1_000);
    expect(notify).toHaveBeenCalledTimes(4);
  });
});
