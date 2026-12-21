import { ChevronDown, ChevronUp, Quote } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';

import { bandTone, paragraphs, TONE_LABEL } from './report';
import { toneColors } from './report-sections';

/** The grader's overall comment: the first paragraph leads; longer comments fold the rest behind "Đọc tiếp". */
export function Overview({ text }: { text: string | null }) {
  const [open, setOpen] = useState(false);
  const parts = paragraphs(text);
  if (!parts.length) return null;
  const shown = open ? parts : parts.slice(0, 1);
  return (
    <View className="rounded-2xl p-4" style={{ backgroundColor: colors.accentSoft, borderLeftWidth: 4, borderLeftColor: colors.accent }}>
      <View className="flex-row items-center gap-1.5"><Quote size={15} color={colors.accentDeep} /><Text weight="extrabold" className="text-sm text-ink">Nhận xét chung</Text></View>
      {shown.map((part, index) => <Text key={index} className={`${index === 0 ? 'mt-1.5' : 'mt-3'} text-[15px] leading-6 text-ink`}>{part}</Text>)}
      {parts.length > 1 ? (
        <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={8} className="mt-2 min-h-9 flex-row items-center gap-1 self-start">
          <Text weight="bold" className="text-sm" style={{ color: colors.accentDeep }}>{open ? 'Thu gọn' : `Đọc tiếp (${parts.length - 1} đoạn)`}</Text>
          {open ? <ChevronUp size={16} color={colors.accentDeep} /> : <ChevronDown size={16} color={colors.accentDeep} />}
        </Pressable>
      ) : null}
    </View>
  );
}

type Criterion = { code: string; name: string; band: number | null; comment: string | null };

/** The criteria, each a card: name, its band on a bar out of 9 with the tone written out, and the comment folded to a few lines. */
export function CriteriaCards({ criteria, title = 'Điểm từng tiêu chí' }: { criteria: Criterion[]; title?: string }) {
  if (!criteria.length) return null;
  return (
    <View className="mt-5">
      <View className="mb-1 flex-row items-end justify-between">
        <Text weight="extrabold" className="text-base text-ink">{title}</Text>
        <Text className="text-xs text-muted">Thang 0 – 9</Text>
      </View>
      {criteria.map((criterion) => <CriterionCard key={criterion.code} criterion={criterion} />)}
    </View>
  );
}

const FOLDED_LINES = 4;

function CriterionCard({ criterion }: { criterion: Criterion }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const tone = criterion.band == null ? null : bandTone(criterion.band);
  const palette = tone ? toneColors(tone) : { tint: colors.muted, soft: colors.surfaceTint };
  const parts = paragraphs(criterion.comment);
  return (
    <View className="mt-2.5 rounded-2xl p-3.5" style={{ backgroundColor: colors.canvas, borderLeftWidth: 4, borderLeftColor: palette.tint }}>
      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <Text weight="extrabold" className="text-[15px] text-ink">{criterion.name}</Text>
          {tone ? <Text weight="bold" className="mt-0.5 text-xs" style={{ color: palette.tint }}>{TONE_LABEL[tone]}</Text> : null}
        </View>
        {criterion.band != null ? (
          <View className="min-w-14 items-center rounded-xl px-2.5 py-1.5" style={{ backgroundColor: palette.soft }}>
            <Text weight="black" className="text-lg text-ink" style={{ fontVariant: ['tabular-nums'] }}>{criterion.band.toFixed(1)}</Text>
          </View>
        ) : null}
      </View>
      {criterion.band != null ? (
        <View className="mt-2.5 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: colors.line }}>
          <View className="h-full rounded-full" style={{ width: `${Math.max(3, (criterion.band / 9) * 100)}%`, backgroundColor: palette.tint }} />
        </View>
      ) : null}
      {parts.length ? (
        <>
          <Text
            className="mt-2.5 text-sm leading-[22px] text-ink"
            numberOfLines={open ? undefined : FOLDED_LINES}
            onTextLayout={(event) => { if (!long && event.nativeEvent.lines.length > FOLDED_LINES) setLong(true); }}>
            {parts.join('\n\n')}
          </Text>
          {long || parts.length > 1 ? (
            <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={8} className="mt-1 min-h-9 flex-row items-center gap-1 self-start">
              <Text weight="bold" className="text-sm" style={{ color: colors.accentDeep }}>{open ? 'Thu gọn' : 'Xem thêm'}</Text>
              {open ? <ChevronUp size={16} color={colors.accentDeep} /> : <ChevronDown size={16} color={colors.accentDeep} />}
            </Pressable>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
