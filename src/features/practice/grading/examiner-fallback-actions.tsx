import { Check } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { FormAlert } from '@/src/components/ui/form-alert';
import { Sheet } from '@/src/components/ui/sheet';
import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';

import { examinerFallbackMessage, sendExaminerFallback, type FallbackSkill } from '../api/examiner-fallback';

const CONSENT_LABEL = 'Tôi đồng ý để giáo viên nghe bản ghi giọng nói của mình để chấm bài.';

/**
 * The way out when the AI could not grade a Writing or Speaking submission: send it to a teacher. The server says
 * whether the submission may be sent (examinerFallbackAvailable), so callers show this only then. Speaking needs the
 * learner's consent that a teacher listens to the recording.
 */
export function ExaminerFallbackActions({ submissionId, skill, onSent, onRetry }: {
  submissionId: string;
  skill: FallbackSkill;
  /** The teacher has the submission: read it again. */
  onSent: () => void;
  /** Grade with the AI again; absent when the screen has no way to do so. */
  onRetry?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // After a successful send the buttons stay hidden until the screen reloads, so a second tap cannot hit a 409.
  const [sent, setSent] = useState(false);
  // State flips one render late; a second tap in the same frame must not send twice.
  const inFlight = useRef(false);
  const needsConsent = skill === 'SPEAKING';

  async function send() {
    if (inFlight.current || (needsConsent && !consent)) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      await sendExaminerFallback(submissionId, skill);
      setSent(true);
      setOpen(false);
      onSent();
    } catch (cause) {
      setError(examinerFallbackMessage(cause));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (sent) return null;

  return (
    <View className="gap-2">
      {onRetry ? <Button label="Chấm lại bằng AI" onPress={onRetry} /> : null}
      <Button label="Gửi giáo viên chấm" variant={onRetry ? 'secondary' : 'primary'} onPress={() => { setConsent(false); setError(''); setOpen(true); }} />
      <Sheet
        visible={open}
        title="Gửi bài này cho giáo viên?"
        dismissable={!busy}
        onClose={() => setOpen(false)}
        footer={(
          <View className="flex-row gap-3">
            <View className="flex-1"><Button label="Để sau" variant="secondary" disabled={busy} onPress={() => setOpen(false)} /></View>
            <View className="flex-1"><Button label="Gửi bài" loading={busy} disabled={needsConsent && !consent} onPress={() => void send()} /></View>
          </View>
        )}>
        <Text className="text-sm leading-5 text-ink">Việc chấm có thể mất vài ngày. Bạn mất số point bằng một lần AI chấm (Premium không mất point). Nếu quá 4 ngày chưa có giáo viên chấm, phí chấm sẽ được hoàn lại.</Text>
        {needsConsent ? (
          <Pressable
            onPress={() => setConsent((value) => !value)}
            disabled={busy}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consent, disabled: busy }}
            className="mt-4 min-h-11 flex-row items-start gap-3">
            <View className="mt-0.5 h-6 w-6 items-center justify-center rounded-md" style={{ borderWidth: 2, borderColor: consent ? colors.accent : colors.line, backgroundColor: consent ? colors.accent : colors.surface }}>
              {consent ? <Check size={16} color="#ffffff" /> : null}
            </View>
            <Text className="flex-1 text-sm leading-5 text-ink">{CONSENT_LABEL}</Text>
          </Pressable>
        ) : null}
        {error ? <View className="mt-3"><FormAlert message={error} /></View> : null}
      </Sheet>
    </View>
  );
}
