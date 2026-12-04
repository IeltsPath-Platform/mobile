import { Headphones, Pause, Play } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';

import { getSpeakingRecordingUrl, type SpeakingSubmissionRecording } from '../../api/speaking';
import { Card } from '../../writing/result/writing-blocks';
import { useRemoteAudio, type RemoteAudioError } from './use-remote-audio';

const ERROR_TEXT: Record<RemoteAudioError, string> = {
  gone: 'Bản ghi này đã hết thời gian lưu nên không nghe lại được.',
  failed: 'Chưa phát được bản ghi. Kiểm tra kết nối rồi thử lại.',
};

/** Which player of a screen is sounding: starting one stops the others. */
export function useOnePlayer() {
  const [active, setActive] = useState<string | null>(null);
  const toggle = useCallback((key: string, on: boolean) => setActive((current) => (on ? key : current === key ? null : current)), []);
  return { active, toggle };
}

export type RemoteAudio = ReturnType<typeof useRemoteAudio>;

/** A play/pause pill for one file; \`tint\` colours it (the learner's own answer, or the teacher's model answer). */
export function AudioButton({ label, spoken, audio, tint = colors.accentDeep, soft = colors.accentSoft }: { label: string; spoken: string; audio: RemoteAudio; tint?: string; soft?: string }) {
  return (
    <View className="gap-1">
      <Pressable
        onPress={() => (audio.playing ? audio.pause() : void audio.play())}
        disabled={audio.loading}
        accessibilityRole="button"
        accessibilityLabel={`${audio.playing ? 'Dừng' : 'Nghe'} ${spoken}`}
        accessibilityState={{ busy: audio.loading }}
        className="min-h-11 flex-row items-center gap-1.5 self-start rounded-full px-4"
        style={{ backgroundColor: soft }}>
        {audio.loading ? <ActivityIndicator size="small" color={tint} /> : audio.playing ? <Pause size={15} color={tint} /> : <Play size={15} color={tint} />}
        <Text weight="bold" className="text-sm" style={{ color: tint }}>{label}</Text>
      </Pressable>
      {audio.error ? <Text className="text-xs" style={{ color: colors.danger }}>{ERROR_TEXT[audio.error]}</Text> : null}
    </View>
  );
}

/** "Part 1 · câu 2", how the learner knows a recording. */
export const recordingTitle = (recording: Pick<SpeakingSubmissionRecording, 'partNo' | 'questionNo'>) => `Part ${recording.partNo} · câu ${recording.questionNo}`;

/** The learner's own answer to one question, fetched from the server when first played. */
export function useOwnRecording(submissionId: string, recording: SpeakingSubmissionRecording, player: ReturnType<typeof useOnePlayer>) {
  const key = `own:${recording.questionVersionId}`;
  const load = useCallback(() => getSpeakingRecordingUrl(submissionId, recording.questionVersionId), [submissionId, recording.questionVersionId]);
  const { toggle } = player;
  const onActive = useCallback((on: boolean) => toggle(key, on), [toggle, key]);
  return useRemoteAudio(load, player.active === key, onActive);
}

/** Every answer the learner sent, to listen to again (the server keeps them for a limited time). */
export function OwnRecordingsCard({ submissionId, recordings }: { submissionId: string; recordings: SpeakingSubmissionRecording[] }) {
  const player = useOnePlayer();
  const stored = recordings.filter((recording) => recording.uploaded);
  if (stored.length === 0) return null;
  return (
    <Card title="Nghe lại bài nói của bạn" Icon={Headphones}>
      {stored.map((recording) => <OwnRecordingRow key={recording.questionVersionId} submissionId={submissionId} recording={recording} player={player} />)}
    </Card>
  );
}

function OwnRecordingRow({ submissionId, recording, player }: { submissionId: string; recording: SpeakingSubmissionRecording; player: ReturnType<typeof useOnePlayer> }) {
  const audio = useOwnRecording(submissionId, recording, player);
  return (
    <View className="mt-2.5 flex-row items-center gap-3 rounded-2xl p-3" style={{ backgroundColor: colors.canvas }}>
      <View className="flex-1">
        <Text weight="bold" className="text-sm text-ink">{recordingTitle(recording)}</Text>
        {recording.question ? <Text numberOfLines={2} className="mt-0.5 text-xs leading-4 text-muted">{recording.question}</Text> : null}
      </View>
      <AudioButton label="Nghe" spoken={`bản ghi ${recordingTitle(recording)}`} audio={audio} />
    </View>
  );
}
