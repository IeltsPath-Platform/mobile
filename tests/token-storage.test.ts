import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const secure = vi.hoisted(() => ({
  values: new Map<string, string>(),
  failWrites: false,
  failReads: false,
}));

vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'afterFirstUnlockThisDeviceOnly',
  getItemAsync: vi.fn(async (key: string) => {
    if (secure.failReads) throw new Error('Keystore locked');
    return secure.values.get(key) ?? null;
  }),
  setItemAsync: vi.fn(async (key: string, value: string) => {
    if (secure.failWrites) throw new Error('Keystore full');
    secure.values.set(key, value);
  }),
  deleteItemAsync: vi.fn(async (key: string) => {
    secure.values.delete(key);
  }),
}));

const SESSION_KEY = 'ieltspath.session';
const tokens = { accessToken: 'access-1', refreshToken: 'refresh-1' };

/** The module keeps the session in memory, so each test loads a fresh copy. */
async function freshStorage() {
  vi.resetModules();
  return (await import('@/src/lib/token-storage')).tokenStorage;
}

beforeEach(() => {
  secure.values.clear();
  secure.failWrites = false;
  secure.failReads = false;
  vi.stubGlobal('__DEV__', false);
});

afterEach(() => vi.unstubAllGlobals());

describe('session storage', () => {
  it('stores both tokens as one value and reads them back after a restart', async () => {
    await (await freshStorage()).save(tokens);

    expect(JSON.parse(secure.values.get(SESSION_KEY) ?? 'null')).toEqual(tokens);
    expect(await (await freshStorage()).load()).toEqual(tokens);
  });

  it('keeps a session saved by an older build in two keys, and moves it to one key on the next save', async () => {
    secure.values.set('ieltspath.accessToken', 'old-access');
    secure.values.set('ieltspath.refreshToken', 'old-refresh');
    const storage = await freshStorage();

    expect(await storage.load()).toEqual({ accessToken: 'old-access', refreshToken: 'old-refresh' });
    await storage.save(tokens);
    expect([...secure.values.keys()]).toEqual([SESSION_KEY]);
  });

  it('treats half of an old session or a damaged value as signed out', async () => {
    secure.values.set('ieltspath.accessToken', 'old-access');
    expect(await (await freshStorage()).load()).toBeNull();

    secure.values.set(SESSION_KEY, JSON.stringify({ accessToken: 'only-access' }));
    expect(await (await freshStorage()).load()).toBeNull();
  });

  it('retries the read after the keystore failed, instead of remembering the failure', async () => {
    secure.values.set(SESSION_KEY, JSON.stringify(tokens));
    secure.failReads = true;
    const storage = await freshStorage();

    expect(await storage.load()).toBeNull();
    secure.failReads = false;
    expect(await storage.load()).toEqual(tokens);
  });

  it('stays signed in for this run when the session cannot be written', async () => {
    secure.failWrites = true;
    const storage = await freshStorage();

    await storage.save(tokens);
    expect(await storage.load()).toEqual(tokens);
    expect(secure.values.has(SESSION_KEY)).toBe(false);
  });

  it('removes every key on sign-out, the old ones included', async () => {
    secure.values.set(SESSION_KEY, JSON.stringify(tokens));
    secure.values.set('ieltspath.accessToken', 'old-access');
    secure.values.set('ieltspath.refreshToken', 'old-refresh');
    const storage = await freshStorage();

    await storage.clear();
    expect(secure.values.size).toBe(0);
    expect(await storage.load()).toBeNull();
  });
});
