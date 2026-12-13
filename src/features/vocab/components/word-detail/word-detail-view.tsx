import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';
import type { WordDetail } from '../../detail-api';
import { CollocationList, ExampleList, MistakeList, ThesaurusList } from './section-lists';
import { SenseCard } from './sense-card';
import { availableSections, resolveSection, type SectionId } from './sections';
import { useWordNotebook } from './use-word-notebook';
import { WordHeader } from './word-header';

/** Detail of one word: header and the sections that have data. Saving, level and notes need a signed-in learner. */
export function WordDetailView({ word, senseId }: { word: WordDetail; senseId?: string }) {
  const sections = availableSections(word);
  const [chosen, setChosen] = useState<SectionId | null>(null);
  const active = resolveSection(sections, chosen);
  const notebook = useWordNotebook(word);

  const requireLogin = () => router.push('/(auth)/login');

  // automaticallyAdjustKeyboardInsets keeps the note input visible above the keyboard.
  return (
    <ScrollView
      contentContainerClassName="gap-4 px-4 pb-10 pt-4"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets>
      <WordHeader word={word} />

      {sections.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerClassName="gap-2">
          {sections.map((section) => {
            const selected = section.id === active;
            return (
              <Pressable
                key={section.id}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={`${section.label}, ${section.count}`}
                onPress={() => setChosen(section.id)}
                className="min-h-11 justify-center rounded-xl px-4"
                style={{ backgroundColor: selected ? colors.accentSoft : colors.surfaceTint }}>
                <Text weight="bold" className="text-sm" style={{ color: selected ? colors.accentDeep : colors.muted }}>
                  {`${section.label} (${section.count})`}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {!notebook.enabled && active === 'senses' ? (
        <Pressable accessibilityRole="button" onPress={requireLogin} className="min-h-11 justify-center rounded-xl bg-accent-soft px-4">
          <Text className="text-sm text-accent-deep">Đăng nhập để lưu từ vào sổ, đặt mức độ hiểu và ghi chú.</Text>
        </Pressable>
      ) : null}
      {notebook.error ? <Text accessibilityRole="alert" className="text-sm text-danger">{notebook.error}</Text> : null}
      {notebook.savedError ? (
        <View className="gap-2">
          <Text accessibilityRole="alert" className="text-sm text-danger">Không tải được trạng thái đã lưu của từ. Thử lại để tiếp tục.</Text>
          <Button variant="secondary" label="Thử lại" onPress={notebook.retrySaved} />
        </View>
      ) : null}

      {active === 'senses' ? (
        <View className="gap-3">
          {word.senses.map((sense, index) => (
            <SenseCard
              key={sense.id}
              lemma={word.lemma}
              sense={sense}
              index={index}
              highlighted={sense.id === senseId}
              notebook={{
                saved: notebook.isSaved(sense.id),
                ready: notebook.enabled ? notebook.ready : true,
                saving: notebook.saving(sense.id),
                level: notebook.levelOf(sense.id),
                levelBusy: notebook.levelBusy,
                onSave: notebook.enabled ? () => notebook.save(sense.id) : requireLogin,
                onLevel: (level) => notebook.selectLevel(sense.id, level),
              }}
            />
          ))}
        </View>
      ) : null}
      {active === 'collocations' ? <CollocationList items={word.collocations} /> : null}
      {active === 'thesaurus' ? <ThesaurusList items={word.thesaurus} /> : null}
      {active === 'mistakes' ? <MistakeList items={word.mistakes} /> : null}
      {active === 'examples' ? <ExampleList items={word.examples} /> : null}
    </ScrollView>
  );
}
