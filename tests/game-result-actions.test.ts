import { describe, expect, it } from 'vitest';

import { decideResultPrimary } from '@/src/features/games/result-actions';

const member = (userId: string, status = 'JOINED') => ({ userId, role: 'PLAYER', status, joinedAt: '', slotNumber: 1, displayName: null });
const room = (status = 'WAITING', members = [member('u1')]) => ({ id: 'r1', status, members });

describe('decideResultPrimary', () => {
  it.each([null, undefined, 'SOLO' as const])('replays when not multiplayer (%s)', (playerMode) => {
    expect(decideResultPrimary({ playerMode, endReason: null, userId: 'u1', room: room() })).toEqual({ kind: 'REPLAY' });
  });

  it('goes back to the room after a multiplayer match (Wordly and Rocket share the rule)', () => {
    expect(decideResultPrimary({ playerMode: 'MULTIPLAYER', endReason: 'WORD_LIMIT_REACHED', userId: 'u1', room: room() })).toEqual({ kind: 'ROOM', roomId: 'r1' });
  });

  it('offers a new room when the room is missing', () => {
    expect(decideResultPrimary({ playerMode: 'MULTIPLAYER', endReason: null, userId: 'u1', room: null })).toEqual({ kind: 'NEW_ROOM' });
  });

  it('offers a new room when the player left the room or the room is not waiting', () => {
    expect(decideResultPrimary({ playerMode: 'MULTIPLAYER', endReason: null, userId: 'u1', room: room('WAITING', [member('u1', 'LEFT')]) })).toEqual({ kind: 'NEW_ROOM' });
    expect(decideResultPrimary({ playerMode: 'MULTIPLAYER', endReason: null, userId: 'u1', room: room('CLOSED') })).toEqual({ kind: 'NEW_ROOM' });
    expect(decideResultPrimary({ playerMode: 'MULTIPLAYER', endReason: null, userId: 'u2', room: room() })).toEqual({ kind: 'NEW_ROOM' });
  });

  it('does not return to a room the player forfeited', () => {
    expect(decideResultPrimary({ playerMode: 'MULTIPLAYER', endReason: 'PLAYER_LEFT', userId: 'u1', room: room() })).toEqual({ kind: 'NEW_ROOM' });
  });
});
