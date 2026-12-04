import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '@/src/lib/api-client';

import type { AudioUrl } from '../../api/speaking';
import { playFromStart } from '../use-recorder';

/** A signed address is asked for again this long before it expires, so playback never starts on a dead link. */
const EXPIRY_MARGIN_MS = 30_000;

export type RemoteAudioError = 'gone' | 'failed';

/**
 * Plays a file the server keeps behind a short-lived signed address: the address is asked for on the first play (and again
 * once it is about to expire), never kept beyond this screen. Only one player of a screen sounds at a time: \`active\` is
 * false when another one started, which pauses this one.
 */
export function useRemoteAudio(loadUrl: () => Promise<AudioUrl>, active: boolean, onActive: (on: boolean) => void) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<RemoteAudioError | null>(null);
  const loaded = useRef<{ until: number } | null>(null);

  useEffect(() => { if (!active && status.playing) player.pause(); }, [active, status.playing, player]);
  useEffect(() => { if (status.didJustFinish) onActive(false); }, [status.didJustFinish, onActive]);

  const play = useCallback(async (fromMs = 0) => {
    onActive(true);
    setError(null);
    try {
      if (!loaded.current || loaded.current.until < Date.now()) {
        setLoading(true);
        const address = await loadUrl();
        player.replace({ uri: address.url });
        loaded.current = { until: Date.now() + address.expiresInSeconds * 1000 - EXPIRY_MARGIN_MS };
      }
      await playFromStart(player);
      if (fromMs > 0) await player.seekTo(fromMs / 1000);
    } catch (cause) {
      onActive(false);
      setError(cause instanceof ApiError && cause.status === 404 ? 'gone' : 'failed');
    } finally {
      setLoading(false);
    }
  }, [loadUrl, onActive, player]);

  const pause = useCallback(() => { player.pause(); onActive(false); }, [onActive, player]);

  return { playing: active && status.playing, loading, error, play, pause };
}
