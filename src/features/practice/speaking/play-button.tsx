import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Pause, Play } from 'lucide-react-native';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { Pressable } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';

import { playFromStart } from './use-recorder';

/** Plays one recording kept on the phone; starting another stops this one (the parent tracks which is active). */
export function PlayButton({ label, uri, active, onToggle, disabled = false }: { label: string; uri: string; active: boolean; onToggle: (on: boolean) => void; disabled?: boolean }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  // Read through a ref: a new callback from the parent must not report the same end of playback twice.
  const toggled = useRef(onToggle);
  useLayoutEffect(() => { toggled.current = onToggle; });
  useEffect(() => { if (!active && status.playing) player.pause(); }, [active, status.playing, player]);
  useEffect(() => { if (status.didJustFinish) { toggled.current(false); void player.seekTo(0); } }, [status.didJustFinish, player]);
  const playing = active && status.playing;
  return (
    <Pressable
      onPress={() => { if (playing) { player.pause(); onToggle(false); } else { onToggle(true); void playFromStart(player); } }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${playing ? 'Dừng phát' : 'Nghe lại'} ${label}`}
      accessibilityState={{ disabled }}
      className="min-h-11 flex-row items-center gap-1.5 rounded-full px-4"
      style={{ backgroundColor: colors.accentSoft, opacity: disabled ? 0.4 : 1 }}>
      {playing ? <Pause size={15} color={colors.accentDeep} /> : <Play size={15} color={colors.accentDeep} />}
      <Text weight="bold" className="text-sm" style={{ color: colors.accentDeep }}>{playing ? 'Đang phát' : 'Nghe lại'}</Text>
    </Pressable>
  );
}
