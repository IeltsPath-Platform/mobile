import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import type { Reward } from '@/src/components/effects/reward-toast';
import { haptics } from '@/src/lib/haptics';
import { createRequestId } from '@/src/lib/request-id';
import { sound } from '@/src/lib/sound';

import { gameApi } from '../api';
import { isGone } from '../errors';
import { PRACTICE_HOME, resultRoute } from '../game-meta';
import { useCountdown } from '../use-countdown';
import { useGameSocket } from '../use-game-socket';
import { useHardwareBack } from '../use-hardware-back';
import type { GameEvent, GameRanking, RocketCurrent, RocketRound, RocketRoundResult } from '../types';
import { mergeRanking } from '../types';
import { recordReview } from '../review-log';
import { cutShort } from './cut-short';

type PendingAnswer = { roundId: string; optionId: string; requestId: string };

/** All Rocket match state: server sync, answering and leaving. */
export function useRocketMatch(matchId: string) {
  const router = useRouter();
  const qc = useQueryClient();
  const connectedRef = useRef(false);
  // The ref serves the answer path synchronously; the state mirrors it for rendering. Every write goes through
  // setPendingAnswer so the two never disagree.
  const pendingAnswer = useRef<PendingAnswer | null>(null);
  const [pendingAnswerView, setPendingAnswerView] = useState<PendingAnswer | null>(null);
  const setPendingAnswer = useCallback((value: PendingAnswer | null) => {
    pendingAnswer.current = value;
    setPendingAnswerView(value);
  }, []);

  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState('');
  const [reward, setReward] = useState<Reward | null>(null);
  const [burst, setBurst] = useState({ n: 0, large: false });
  const [damage, setDamage] = useState(0);
  // Consecutive-correct counter is cosmetic; scoring stays on the server.
  const streak = useRef(0);

  const finished = useRef(false);
  const showResult = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    void qc.invalidateQueries({ queryKey: ['games', 'active'] });
    router.replace(resultRoute(matchId, 'ROCKET'));
  }, [matchId, qc, router]);

  const match = useQuery({
    queryKey: ['games', 'match', matchId],
    queryFn: () => gameApi.getMatch(matchId),
    enabled: Boolean(matchId),
    refetchInterval: () => (connectedRef.current ? 30_000 : 5_000),
    retry: 1,
  });

  const current = useQuery({
    queryKey: ['games', 'rocket-current', matchId],
    queryFn: ({ signal }) => gameApi.rocketCurrent(matchId, signal),
    enabled: Boolean(matchId),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data?.matchFinished || isGone(query.state.error)) return false;
      const round = data?.round;
      if (round && !round.deadlineAt) {
        // The server opens the round at opensAt; poll right around that moment.
        const untilOpen = Date.parse(round.opensAt) - Date.parse(data.serverTime);
        return Math.max(1_000, Math.min(5_000, untilOpen + 250));
      }
      return connectedRef.current ? 10_000 : 5_000;
    },
    retry: 2,
  });

  const multiplayer = match.data?.playerMode === 'MULTIPLAYER';
  const ranking = useQuery({
    queryKey: ['games', 'ranking', matchId],
    queryFn: () => gameApi.ranking(matchId),
    enabled: Boolean(matchId) && multiplayer,
    refetchInterval: () => (connectedRef.current ? false : 10_000),
  });

  const round = current.data?.round;
  const { refetch: refetchCurrent } = current;
  const roundsSeen = useRef(new Map<string, RocketRound>());
  useEffect(() => {
    if (round) roundsSeen.current.set(round.roundId, round);
  }, [round]);
  // Keep a display-only record of every resolved question for the result screen.
  const logRound = useCallback(
    (resolved: RocketRoundResult, read?: Pick<RocketCurrent, 'matchFinished' | 'serverTime'>) => {
      const seen = roundsSeen.current.get(resolved.roundId);
      if (!seen || (read && cutShort(seen, resolved, read))) return;
      const wordOf = (optionId: string | null) => seen.options.find((option) => option.optionId === optionId)?.word ?? null;
      recordReview(matchId, {
        id: resolved.roundId,
        meaning: seen.meaning,
        correct: resolved.correct,
        answer: wordOf(resolved.correctOptionId),
        yours: resolved.correct ? null : (wordOf(resolved.chosenOptionId) ?? 'Hết giờ, chưa chọn'),
      });
    },
    [matchId],
  );
  const onEvent = useCallback(
    (event: GameEvent) => {
      if (event.match) qc.setQueryData(['games', 'match', matchId], event.match);
      if (event.ranking) {
        const incoming = event.ranking;
        qc.setQueryData<GameRanking>(['games', 'ranking', matchId], (existing) => mergeRanking(existing ?? null, incoming));
      }
      if (event.type === 'MATCH_FINISHED') {
        // The last question's outcome comes only with a round read: take it before leaving, or the review misses it.
        // A stalled read must not hold the player on a finished match.
        const lastRead = refetchCurrent().then(({ data }) => { if (data?.lastRoundResult) logRound(data.lastRoundResult, data); });
        void Promise.race([lastRead, new Promise((resolve) => setTimeout(resolve, 2_000))]).finally(showResult);
        return;
      }
      if (event.type === 'ROOM_CLOSED' || event.type === 'PLAYER_KICKED') setError(event.message ?? 'Phòng chơi đã kết thúc.');
      // CONNECTED: the server makes a disconnected player active again before sending it; until the round is read
      // again the answers stay locked.
      if (['CONNECTED', 'ROCKET_ROUND_STARTED', 'ROCKET_ROUND_RESULT', 'MATCH_STATE', 'MATCH_STARTED'].includes(event.type)) {
        void qc.invalidateQueries({ queryKey: ['games', 'rocket-current', matchId] });
      }
      if (['MATCH_STATE', 'MATCH_STARTED'].includes(event.type) && !event.match) {
        void qc.invalidateQueries({ queryKey: ['games', 'match', matchId] });
      }
      if (event.type === 'RANKING_UPDATED' && !event.ranking) {
        void qc.invalidateQueries({ queryKey: ['games', 'ranking', matchId] });
      }
    },
    [logRound, matchId, qc, refetchCurrent, showResult],
  );
  const connected = useGameSocket(match.data?.roomId ?? null, matchId, onEvent);
  useLayoutEffect(() => { connectedRef.current = connected; });

  // Server time minus device time, taken when the answer arrived (`dataUpdatedAt` is the phone's clock at that moment).
  const offset = current.data?.serverTime ? Date.parse(current.data.serverTime) - current.dataUpdatedAt : 0;

  // The server sets deadlineAt only when a round is open: keep answers locked until then.
  const awaitingOpen = Boolean(round && !round.deadlineAt);
  const secondsLeft = useCountdown(round ? (round.deadlineAt ?? round.opensAt) : null, offset) ?? 0;

  // The highlighted option follows the server's record of the round (adjusted while rendering, when it changes).
  const answeredOption = round?.me.answered ? round.me.optionId : null;
  const selectionSource = JSON.stringify([round?.roundId ?? null, round?.me.answered ?? null, round?.me.optionId ?? null]);
  const [seenSelectionSource, setSeenSelectionSource] = useState<string | null>(null);
  if (selectionSource !== seenSelectionSource) {
    setSeenSelectionSource(selectionSource);
    setSelectedOption(answeredOption);
  }

  useEffect(() => {
    if (current.data?.matchFinished) showResult();
  }, [current.data?.matchFinished, showResult]);

  const { refetch: refetchMatch } = match;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void refetchCurrent();
      void refetchMatch();
    });
    return () => subscription.remove();
  }, [refetchCurrent, refetchMatch]);

  // Feedback fires once per resolved round.
  const reportedRounds = useRef(new Set<string>());
  const result = current.data?.lastRoundResult;
  const seeded = useRef(false);
  const lastRoundNumber = useRef(0);
  const roundNumber = round?.number;
  useEffect(() => {
    if (roundNumber !== undefined) lastRoundNumber.current = roundNumber;
  }, [roundNumber]);
  // Reads the latest render's values; the effect below decides when it runs.
  const reportRoundResult = useEffectEvent(() => {
    if (!current.isSuccess) return;
    // A result already present on the first load (mount/resume) is old news; do not celebrate it.
    const firstLoad = !seeded.current;
    seeded.current = true;
    if (!result || reportedRounds.current.has(result.roundId)) return;
    reportedRounds.current.add(result.roundId);
    logRound(result, current.data);
    if (firstLoad) return;
    const next = (kind: Reward['kind'], title: string, subtitle?: string) =>
      setReward((previous) => ({ id: (previous?.id ?? 0) + 1, kind, title, subtitle }));
    if (result.correct) {
      streak.current += 1;
      const total = current.data?.settings.questionCount ?? 0;
      const resolvedNumber = round && round.roundId !== result.roundId ? round.number - 1 : lastRoundNumber.current;
      const halfway = total >= 6 && resolvedNumber === Math.ceil(total / 2);
      const points = `+${result.points} điểm`;
      if (halfway) next('milestone', 'Nửa chặng rồi!', points);
      else if (streak.current >= 2) next('streak', `Chuỗi ${streak.current} liên tiếp!`, points);
      else next('solved', 'Chính xác!', points);
      setBurst((previous) => ({ n: previous.n + 1, large: halfway || streak.current >= 3 }));
      haptics.success();
      void sound.play(streak.current >= 2 || halfway ? 'match' : 'correct');
    } else {
      streak.current = 0;
      next('life', 'Chưa đúng', `Còn ${result.livesRemaining} mạng`);
      setDamage((previous) => previous + 1);
      haptics.error();
      void sound.play('wrong');
    }
  });
  // Once per new result id, and when the first successful load arrives.
  useEffect(() => {
    reportRoundResult();
  }, [result?.roundId, current.isSuccess]);

  const pendingForRound = pendingAnswerView?.roundId === round?.roundId ? pendingAnswerView : null;

  const answer = useCallback(
    async (optionId: string) => {
      if (!round || round.me.answered || awaitingOpen || busy) return;
      const existing = pendingAnswer.current;
      if (existing?.roundId === round.roundId && existing.optionId !== optionId) return;
      const pending: PendingAnswer =
        existing?.roundId === round.roundId && existing.optionId === optionId
          ? existing
          : { roundId: round.roundId, optionId, requestId: createRequestId() };
      setPendingAnswer(pending);
      haptics.select();
      setSelectedOption(optionId);
      setBusy(true);
      setError('');
      try {
        const ack = await gameApi.rocketAnswer(matchId, round.roundId, pending.requestId, optionId);
        setPendingAnswer(null);
        if (ack.roundResult) logRound(ack.roundResult);
        if (ack.roundResult?.matchFinished) {
          showResult();
          return;
        }
        qc.setQueryData<RocketCurrent>(['games', 'rocket-current', matchId], (latest) => {
          if (!latest?.round || latest.round.roundId !== ack.roundId) return latest;
          if (ack.roundResult) {
            return { ...latest, round: null, lastRoundResult: ack.roundResult, matchFinished: ack.roundResult.matchFinished };
          }
          return { ...latest, round: { ...latest.round, me: { answered: true, optionId: ack.optionId } } };
        });
        // The ACK is authoritative; a failed resync must not un-answer the question.
        void refetchCurrent();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Không gửi được câu trả lời. Hãy thử lại đáp án đã chọn.');
        void refetchCurrent();
      } finally {
        setBusy(false);
      }
    },
    [round, awaitingOpen, busy, matchId, qc, refetchCurrent, showResult, logRound, setPendingAnswer],
  );

  const leave = useCallback(async () => {
    if (leaving) return;
    setLeaving(true);
    setError('');
    try {
      const response = await gameApi.leaveMatch(matchId);
      await qc.invalidateQueries({ queryKey: ['games', 'active'] });
      if (response.resultAvailable) router.replace(resultRoute(matchId, 'ROCKET'));
      else router.replace(PRACTICE_HOME);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể rời ván chơi.');
    } finally {
      setLeaving(false);
    }
  }, [leaving, matchId, qc, router]);

  const confirmLeave = useCallback(
    () =>
      Alert.alert('Rời ván Tên lửa?', 'Bạn sẽ giữ điểm đã có nhưng rời khỏi lượt chơi.', [
        { text: 'Ở lại', style: 'cancel' },
        { text: 'Rời ván', style: 'destructive', onPress: () => void leave() },
      ]),
    [leave],
  );
  useHardwareBack(confirmLeave, Boolean(current.data) && !current.data?.matchFinished && !isGone(current.error));

  return {
    match,
    current,
    ranking,
    round,
    result,
    connected,
    multiplayer,
    awaitingOpen,
    secondsLeft,
    serverOffset: offset,
    selectedOption,
    pendingForRound,
    busy,
    leaving,
    error,
    answer,
    confirmLeave,
    reward,
    clearReward: useCallback(() => setReward(null), []),
    burst,
    damage,
  };
}
