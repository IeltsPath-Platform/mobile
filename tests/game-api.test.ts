import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiRequestMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn() }));

vi.mock('@/src/lib/api-client', () => ({ apiRequest: apiRequestMock }));

import { gameApi } from '@/src/features/games/api';

beforeEach(() => apiRequestMock.mockReset());

describe('game API requests', () => {
  it('escapes room and match ids so an id can never change the path', async () => {
    await gameApi.getRoom('room/1?x');
    await gameApi.leaveMatch('match 2');

    expect(apiRequestMock.mock.calls[0][0]).toBe('/api/games/rooms/room%2F1%3Fx');
    expect(apiRequestMock.mock.calls[1]).toEqual(['/api/games/matches/match%202/leave', { method: 'POST', auth: true }]);
  });

  it('joins a room by its code', async () => {
    await gameApi.join('AB7K2Q');
    expect(apiRequestMock).toHaveBeenCalledWith('/api/games/rooms/code/AB7K2Q/join', { method: 'POST', auth: true });
  });

  it('sends a guess with its request id, so a retried guess is counted once', async () => {
    const body = { requestId: 'req-1', playerWordId: 'word-1', guess: 'TREE' };
    await gameApi.guess('match-1', body);

    expect(apiRequestMock).toHaveBeenCalledWith('/api/games/matches/match-1/guesses', { method: 'POST', body, auth: true });
  });

  it('asks for the hint of the current word with a request id', async () => {
    await gameApi.hint('match-1', 'word/1', 'req-2');
    expect(apiRequestMock).toHaveBeenCalledWith('/api/games/matches/match-1/words/word%2F1/hint', {
      method: 'POST',
      body: { requestId: 'req-2' },
      auth: true,
    });
  });

  it('marks a player ready or not ready', async () => {
    await gameApi.ready('room-1', false);
    expect(apiRequestMock).toHaveBeenCalledWith('/api/games/rooms/room-1/ready', { method: 'POST', body: { ready: false }, auth: true });
  });

  it('saves room settings with PUT', async () => {
    const body = { initialLives: 4, wordLimit: null, timeEnabled: true };
    await gameApi.settings('room-1', body);
    expect(apiRequestMock).toHaveBeenCalledWith('/api/games/rooms/room-1/settings', { method: 'PUT', body, auth: true });
  });

  it('sends a Rocket answer to the round it belongs to', async () => {
    await gameApi.rocketAnswer('match-1', 'round-3', 'req-3', 'option-b');
    expect(apiRequestMock).toHaveBeenCalledWith('/api/games/rocket/matches/match-1/rounds/round-3/answers', {
      method: 'POST',
      body: { requestId: 'req-3', optionId: 'option-b' },
      auth: true,
    });
  });

  it('passes the cancel signal on when it reloads the current word', async () => {
    const signal = new AbortController().signal;
    await gameApi.current('match-1', signal);
    expect(apiRequestMock).toHaveBeenCalledWith('/api/games/matches/match-1/words/current', { auth: true, signal });
  });

  it('signs every game request in', async () => {
    await gameApi.catalog();
    await gameApi.wordFilters('WORDLY');
    await gameApi.activeGame();
    for (const [, options] of apiRequestMock.mock.calls) expect(options).toMatchObject({ auth: true });
  });
});
