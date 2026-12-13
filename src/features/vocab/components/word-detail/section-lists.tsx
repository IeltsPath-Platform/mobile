import { ArrowRight, Check, X } from 'lucide-react-native';
import { View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';
import type { WordCollocation, WordExample, WordMistake, WordRelation } from '../../detail-api';
import { PronunciationButton } from './pronunciation-button';

export function CollocationList({ items }: { items: WordCollocation[] }) {
  return (
    <View className="gap-2">
      {items.map((item) => (
        <View key={item.key} className="gap-1 rounded-xl border border-line bg-surface p-3">
          <Text weight="bold" className="text-base text-ink">{item.phrase}</Text>
          {item.meaning ? <Text className="text-sm text-muted">{item.meaning}</Text> : null}
          {item.example ? <Text className="text-sm italic leading-5 text-muted">{item.example}</Text> : null}
        </View>
      ))}
    </View>
  );
}

function RelationGroup({ title, items, tint, soft }: { title: string; items: WordRelation[]; tint: string; soft: string }) {
  if (items.length === 0) return null;
  return (
    <View className="gap-2">
      <Text weight="bold" className="text-xs uppercase" style={{ color: tint }}>{title}</Text>
      <View className="flex-row flex-wrap gap-2">
        {items.map((item) => (
          <View key={item.key} className="min-h-9 justify-center rounded-xl px-3" style={{ backgroundColor: soft }}>
            <Text weight="semibold" className="text-sm text-ink">{item.word}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function ThesaurusList({ items }: { items: WordRelation[] }) {
  return (
    <View className="gap-4">
      <RelationGroup title="Từ đồng nghĩa" items={items.filter((item) => item.relation === 'SYNONYM')} tint={colors.success} soft={colors.successSoft} />
      <RelationGroup title="Từ trái nghĩa" items={items.filter((item) => item.relation === 'ANTONYM')} tint={colors.danger} soft={colors.dangerSoft} />
    </View>
  );
}

export function MistakeList({ items }: { items: WordMistake[] }) {
  return (
    <View className="gap-3">
      {items.map((item) => (
        <View key={item.key} className="gap-2 rounded-xl border border-line bg-surface p-3">
          <View className="flex-row items-start gap-2">
            <X size={16} color={colors.danger} style={{ marginTop: 3 }} />
            <Text weight="semibold" className="flex-1 text-sm text-danger" style={{ textDecorationLine: 'line-through' }}>{item.wrong}</Text>
          </View>
          <View className="flex-row items-start gap-2">
            <Check size={16} color={colors.success} style={{ marginTop: 3 }} />
            <Text weight="semibold" className="flex-1 text-sm text-success">{item.correct}</Text>
          </View>
          {item.explanation ? (
            <View className="flex-row items-start gap-2">
              <ArrowRight size={16} color={colors.muted} style={{ marginTop: 3 }} />
              <Text className="flex-1 text-sm leading-5 text-muted">{item.explanation}</Text>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

export function ExampleList({ items }: { items: WordExample[] }) {
  return (
    <View className="gap-2">
      {items.map((item) => (
        <View key={item.key} className="flex-row items-start gap-2 rounded-xl border border-line bg-surface p-3">
          <View className="flex-1 gap-1">
            <Text weight="semibold" className="text-sm leading-5 text-ink">{item.sentence}</Text>
            {item.translation ? <Text className="text-sm leading-5 text-muted">{item.translation}</Text> : null}
          </View>
          {item.audio ? <PronunciationButton text={item.sentence} audioUrl={item.audio} accessibilityLabel={`Nghe câu ví dụ: ${item.sentence}`} /> : null}
        </View>
      ))}
    </View>
  );
}
