import { Lightbulb } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { TextField } from '@/src/components/ui/text-field';
import { colors } from '@/src/theme';
import { hintText, maxHintLetters } from '../answer';

type TypedAnswerProps = {
  label?: string;
  placeholder?: string;
  /** `hinted` is true when the learner asked for at least one letter first. */
  onSubmit: (typed: string, hinted?: boolean) => void;
  /** "Không biết?" — counts as a wrong answer. */
  onGiveUp?: () => void;
  /** The expected answer; when set a "Gợi ý" button reveals its first letter, then one more per tap. */
  hintAnswer?: string;
};

/** Free-text answer with a submit button; the keyboard's return key submits too. */
export function TypedAnswer({ label = 'Câu trả lời', placeholder = 'Nhập thuật ngữ…', onSubmit, onGiveUp, hintAnswer }: TypedAnswerProps) {
  const [typed, setTyped] = useState('');
  const [hintLetters, setHintLetters] = useState(0);
  const submit = () => {
    if (typed.trim()) onSubmit(typed, hintLetters > 0);
  };
  // Revealing every letter would just be the answer; stop one short.
  const hintLimit = hintAnswer ? Math.max(1, maxHintLetters(hintAnswer) - 1) : 0;
  return (
    <View className="gap-3">
      {hintLetters > 0 && hintAnswer ? (
        <Text accessibilityLiveRegion="polite" weight="bold" className="text-center text-xl tracking-widest text-accent-deep">
          {hintText(hintAnswer, hintLetters)}
        </Text>
      ) : null}
      <TextField
        label={label}
        value={typed}
        onChangeText={setTyped}
        placeholder={placeholder}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Button label="Trả lời" disabled={!typed.trim()} onPress={submit} />
      {hintAnswer && hintLetters < hintLimit ? (
        <Button
          variant="secondary"
          label={hintLetters === 0 ? 'Gợi ý' : 'Gợi ý thêm một chữ'}
          icon={<Lightbulb size={18} color={colors.accentDeep} />}
          onPress={() => setHintLetters((count) => count + 1)}
        />
      ) : null}
      {onGiveUp ? <Button variant="ghost" label="Không biết?" onPress={onGiveUp} /> : null}
    </View>
  );
}
