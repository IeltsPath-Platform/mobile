import { Check, X } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';

type AnswerFeedbackProps = {
  correct: boolean;
  /** Headline, e.g. "Chính xác!" or "Gần đúng, chỉ sai dấu." */
  message: string;
  /** Shown when the answer was wrong. */
  answer: string;
  /** Lets the learner overrule a near miss ("Tôi đã trả lời đúng"). */
  onOverride?: () => void;
  onContinue: () => void;
  continueLabel?: string;
  busy?: boolean;
};

export function AnswerFeedback({ correct, message, answer, onOverride, onContinue, continueLabel = 'Tiếp tục', busy = false }: AnswerFeedbackProps) {
  const tint = correct ? colors.success : colors.danger;
  return (
    <View
      accessibilityLiveRegion="polite"
      className="gap-3 rounded-2xl p-4"
      style={{ backgroundColor: correct ? colors.successSoft : colors.dangerSoft, borderWidth: 2, borderColor: tint }}>
      <View className="flex-row items-center gap-2">
        {correct ? <Check size={22} color={tint} /> : <X size={22} color={tint} />}
        <Text weight="bold" className="flex-1 text-base text-ink">
          {message}
        </Text>
      </View>
      {correct ? null : (
        <Text className="text-base leading-6 text-ink">
          Đáp án: <Text weight="black">{answer}</Text>
        </Text>
      )}
      {!correct && onOverride ? <Button variant="secondary" label="Tôi đã trả lời đúng" disabled={busy} onPress={onOverride} /> : null}
      <Button label={continueLabel} loading={busy} disabled={busy} onPress={onContinue} />
    </View>
  );
}
