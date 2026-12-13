import { View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import type { WordDetail } from '../../detail-api';
import { PronunciationButton } from './pronunciation-button';
import { partOfSpeechLabel } from './sections';

function Badge({ children }: { children: string }) {
  return (
    <View className="rounded-lg bg-accent-soft px-2 py-1">
      <Text weight="bold" className="text-xs text-accent-deep">{children}</Text>
    </View>
  );
}

/** Lemma, part of speech, IPA with UK/US audio and the CEFR / frequency / AWL facts. */
export function WordHeader({ word }: { word: WordDetail }) {
  const hasRegional = Boolean(word.ipaUk || word.ipaUs || word.audioUk || word.audioUs);
  const pos = partOfSpeechLabel(word.partOfSpeech);
  return (
    <View className="gap-3 rounded-2xl border border-line bg-surface p-4">
      <View className="flex-row flex-wrap items-baseline gap-x-3 gap-y-1">
        <Text accessibilityRole="header" weight="black" className="text-3xl text-ink">{word.lemma}</Text>
        {pos ? <Text className="text-base italic text-muted">{pos}</Text> : null}
      </View>

      <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1">
        {hasRegional ? (
          <>
            {word.ipaUk || word.audioUk ? (
              <View className="flex-row items-center gap-1">
                {word.ipaUk ? <Text className="text-sm text-ink">{word.ipaUk}</Text> : null}
                <PronunciationButton text={word.lemma} audioUrl={word.audioUk} label="UK" accessibilityLabel={`Nghe phát âm Anh-Anh: ${word.lemma}`} />
              </View>
            ) : null}
            {word.ipaUs || word.audioUs ? (
              <View className="flex-row items-center gap-1">
                {word.ipaUs ? <Text className="text-sm text-ink">{word.ipaUs}</Text> : null}
                <PronunciationButton text={word.lemma} audioUrl={word.audioUs} label="US" accessibilityLabel={`Nghe phát âm Anh-Mỹ: ${word.lemma}`} />
              </View>
            ) : null}
          </>
        ) : (
          <View className="flex-row items-center gap-1">
            {word.ipa ? <Text className="text-sm text-ink">{word.ipa}</Text> : null}
            <PronunciationButton text={word.lemma} audioUrl={word.audio} accessibilityLabel={`Nghe phát âm: ${word.lemma}`} />
          </View>
        )}
      </View>

      {word.cefrLevel || word.academicWordList || word.frequencyRank != null ? (
        <View className="flex-row flex-wrap gap-2">
          {word.cefrLevel ? <Badge>{`CEFR ${word.cefrLevel}`}</Badge> : null}
          {word.academicWordList ? <Badge>Academic Word List</Badge> : null}
          {word.frequencyRank != null ? <Badge>{`Tần suất #${word.frequencyRank}`}</Badge> : null}
        </View>
      ) : null}
    </View>
  );
}
