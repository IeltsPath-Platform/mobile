import type { GameRoom, PlayerMode } from './types';

export type ResultPrimary =
  | { kind: 'ROOM'; roomId: string }
  | { kind: 'REPLAY' }
  | { kind: 'NEW_ROOM' };

type RoomView = Pick<GameRoom, 'id' | 'status' | 'members'>;

/**
 * What the result screen's main button does. After a multiplayer match the server returns the room to
 * WAITING and keeps the members, so the way back is the room itself; a new game would be refused behind
 * the "game in progress" banner. A solo room is closed by the server when a new game is created, so
 * replay is safe there. `room` is null when the room is gone (closed, left, or not reachable).
 */
export function decideResultPrimary(input: {
  playerMode: PlayerMode | null | undefined;
  endReason: string | null | undefined;
  userId: string | null | undefined;
  room: RoomView | null | undefined;
}): ResultPrimary {
  if (input.playerMode !== 'MULTIPLAYER') return { kind: 'REPLAY' };
  const { room, userId } = input;
  const inRoom = Boolean(room && userId && room.members.some((m) => m.userId === userId && m.status !== 'LEFT'));
  if (room && room.status === 'WAITING' && inRoom && input.endReason !== 'PLAYER_LEFT') {
    return { kind: 'ROOM', roomId: room.id };
  }
  return { kind: 'NEW_ROOM' };
}
