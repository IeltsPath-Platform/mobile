import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const storage = vi.hoisted(() => ({ values: new Map<string, string>(), failWrites: false }));

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => storage.values.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      if (storage.failWrites) throw new Error('Disk full');
      storage.values.set(key, value);
    }),
  },
}));
// The hook's update is a plain async function once React state is reduced to values.
vi.mock('react', () => ({
  useState: <T,>(value: T) => [value, () => undefined],
  useEffect: () => undefined,
  useCallback: <T,>(callback: T) => callback,
}));

const KEY = '@ielts/app-settings/v1';

/** Settings are cached in the module, so each test loads a fresh copy. */
async function freshSettings() {
  vi.resetModules();
  return import('@/src/features/settings/use-app-settings');
}

beforeEach(() => {
  storage.values.clear();
  storage.failWrites = false;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

describe('app settings', () => {
  it('starts from medium text, the system theme, and sound and music on', async () => {
    const { getAppSettings } = await freshSettings();
    expect(await getAppSettings()).toEqual({ fontSize: 'M', theme: 'system', soundEnabled: true, musicEnabled: true });
  });

  it('reads saved settings and drops values this version does not know', async () => {
    storage.values.set(KEY, JSON.stringify({ fontSize: 'XL', theme: 'sepia', soundEnabled: false, reminderEnabled: true }));
    const { getAppSettings } = await freshSettings();

    expect(await getAppSettings()).toEqual({ fontSize: 'M', theme: 'system', soundEnabled: false, musicEnabled: true });
  });

  it('falls back to the defaults when the saved value is damaged', async () => {
    storage.values.set(KEY, '{not json');
    const { getAppSettings, DEFAULT_APP_SETTINGS } = await freshSettings();

    expect(await getAppSettings()).toEqual(DEFAULT_APP_SETTINGS);
  });

  it('saves a change, keeps the other settings and tells the listeners', async () => {
    const { useAppSettings, getAppSettings, subscribeAppSettings } = await freshSettings();
    const listener = vi.fn();
    const unsubscribe = subscribeAppSettings(listener);

    await useAppSettings().update({ theme: 'dark', fontSize: 'L' });

    expect(JSON.parse(storage.values.get(KEY) ?? '{}')).toEqual({ fontSize: 'L', theme: 'dark', soundEnabled: true, musicEnabled: true });
    expect(await getAppSettings()).toMatchObject({ theme: 'dark', fontSize: 'L' });
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    await useAppSettings().update({ soundEnabled: false });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('turns an unknown theme into the system theme', async () => {
    const { useAppSettings, getAppSettings } = await freshSettings();
    await useAppSettings().update({ theme: 'sepia' as 'dark' });
    expect((await getAppSettings()).theme).toBe('system');
  });

  it('keeps the change for this session when it cannot be saved', async () => {
    storage.failWrites = true;
    const { useAppSettings, getAppSettings } = await freshSettings();

    await useAppSettings().update({ musicEnabled: false });
    expect((await getAppSettings()).musicEnabled).toBe(false);
    expect(storage.values.has(KEY)).toBe(false);
  });
});
