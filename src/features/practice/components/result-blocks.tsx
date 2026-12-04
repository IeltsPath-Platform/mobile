import { ArrowUpRight, BookOpen, ChevronDown, ChevronUp, CircleCheck, CircleHelp, Quote, Repeat, TrendingUp, Wrench, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { colors, darkColors } from '@/src/theme';

/* Shared pieces of the Writing and Speaking result screens. Colours are read at render: they follow the theme. */

export type BandTone = 'good' | 'fair' | 'weak';

export const bandToneOf = (band: number): BandTone => (band >= 6.5 ? 'good' : band >= 5 ? 'fair' : 'weak');
export const TONE_TEXT: Record<BandTone, string> = { good: 'Tốt', fair: 'Khá', weak: 'Cần cải thiện' };

export function toneColors(tone: BandTone | null) {
  if (tone === 'good') return { tint: colors.success, soft: colors.successSoft };
  if (tone === 'fair') return { tint: colors.warning, soft: colors.warmSoft };
  if (tone === 'weak') return { tint: colors.danger, soft: colors.dangerSoft };
  return { tint: colors.muted, soft: colors.surfaceTint };
}

export { isDark };

/** A small neutral square holding a section's icon: colour is kept for what carries meaning (levels, right and wrong). */
export function IconTile({ Icon, size = 32 }: { Icon: LucideIcon; size?: number }) {
  return (
    <View className="items-center justify-center rounded-xl" style={{ width: size, height: size, backgroundColor: colors.surfaceTint }}>
      <Icon size={size * 0.55} color={colors.ink} strokeWidth={2.2} />
    </View>
  );
}

/**
 * One criterion: name, what it means, its level written out, the band in a chip and a bar out of 9 in the level's colour.
 * The weakest criterion also says so in words, never by colour alone.
 */
export function CriterionMeter({ name, meaning, band, weakest = false }: { name: string; meaning?: string; band: number | null; weakest?: boolean }) {
  const tone = band === null ? null : bandToneOf(band);
  const { tint, soft } = toneColors(tone);
  return (
    <View className="py-2.5">
      <View className="flex-row items-center gap-3">
        <View className="flex-1">
          <Text weight="bold" className="text-[15px] text-ink">{name}</Text>
          <Text className="mt-0.5 text-xs text-muted">
            {meaning ? `${meaning} · ` : ''}
            {tone ? <Text weight="bold" className="text-xs" style={{ color: tint }}>{TONE_TEXT[tone]}</Text> : 'Chưa có điểm'}
            {weakest ? <Text weight="bold" className="text-xs" style={{ color: colors.danger }}> · thấp nhất</Text> : null}
          </Text>
        </View>
        <View className="min-w-14 items-center rounded-xl px-2.5 py-1" style={{ backgroundColor: soft }}>
          <Text weight="black" className="text-lg text-ink" style={{ fontVariant: ['tabular-nums'] }}>{band === null ? '—' : band.toFixed(1)}</Text>
        </View>
      </View>
      <View className="mt-2 h-2 overflow-hidden rounded-full" style={{ backgroundColor: colors.line }}>
        <View className="h-full rounded-full" style={{ width: `${Math.max(3, ((band ?? 0) / 9) * 100)}%`, backgroundColor: tint }} />
      </View>
    </View>
  );
}

const isDark = () => colors.canvas === darkColors.canvas;

/** The grader sometimes starts a fix or rule mid-sentence ("thêm một câu…"); shown on its own it reads better capitalised. */
export const capitalise = (text: string) => text.charAt(0).toLocaleUpperCase('vi') + text.slice(1);

export type NoteKind = 'good' | 'improve' | 'fix' | 'rule' | 'drill' | 'why' | 'next';

function noteLook(kind: NoteKind): { Icon: LucideIcon; label: string; tint: string } {
  switch (kind) {
    case 'good': return { Icon: CircleCheck, label: 'Làm tốt', tint: colors.success };
    case 'improve': return { Icon: TrendingUp, label: 'Cần cải thiện', tint: isDark() ? colors.warning : colors.warmShade };
    case 'why': return { Icon: CircleHelp, label: 'Tại sao sai?', tint: colors.danger };
    case 'fix': return { Icon: Wrench, label: 'Cách sửa', tint: colors.muted };
    case 'rule': return { Icon: BookOpen, label: 'Quy tắc', tint: colors.muted };
    case 'drill': return { Icon: Repeat, label: 'Luyện tập', tint: colors.muted };
    default: return { Icon: ArrowUpRight, label: 'Để lên band cao hơn', tint: colors.muted };
  }
}

/**
 * A labelled explanation: a small label with its icon on its own line, then the text, so "why", "rule" and "fix" can be
 * told apart at a glance. Only labels that carry meaning are coloured (good, to improve, why it is wrong).
 */
export function Note({ kind, label, text, items, children }: { kind: NoteKind; label?: string; text?: string | null; items?: string[]; children?: ReactNode }) {
  const look = noteLook(kind);
  if (!text && !items?.length && !children) return null;
  return (
    <View>
      <View className="flex-row items-center gap-1.5">
        <look.Icon size={14} color={look.tint} strokeWidth={2.4} />
        <Text weight="extrabold" className="text-[13px]" style={{ color: look.tint }}>{label ?? look.label}</Text>
      </View>
      {text ? <Text className="mt-0.5 text-[15px] leading-6 text-ink">{capitalise(text.trim())}</Text> : null}
      {items?.map((item, index) => (
        <View key={index} className="mt-1 flex-row gap-2">
          <View className="mt-[10px] h-1 w-1 rounded-full" style={{ backgroundColor: colors.muted }} />
          <Text className="flex-1 text-[15px] leading-6 text-ink">{capitalise(item.trim())}</Text>
        </View>
      ))}
      {children}
    </View>
  );
}

/** What was written and what to write instead, one above the other. */
export function FixPair({ wrong, right }: { wrong: string; right?: string | null }) {
  return (
    <View className="gap-1.5">
      <View className="flex-row items-start gap-2 rounded-xl px-3 py-2" style={{ backgroundColor: colors.dangerSoft }}>
        <Text weight="extrabold" className="w-16 pt-0.5 text-[11px] uppercase" style={{ color: colors.danger }}>Bạn viết</Text>
        <Text className="flex-1 text-[15px] leading-6 text-ink" style={{ textDecorationLine: 'line-through', textDecorationColor: colors.danger }}>{wrong}</Text>
      </View>
      {right ? (
        <View className="flex-row items-start gap-2 rounded-xl px-3 py-2" style={{ backgroundColor: colors.successSoft }}>
          <Text weight="extrabold" className="w-16 pt-0.5 text-[11px] uppercase" style={{ color: colors.success }}>Nên viết</Text>
          <Text weight="bold" className="flex-1 text-[15px] leading-6 text-ink">{right}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** A round number badge for ordered steps. */
export function StepNumber({ value }: { value: number }) {
  return (
    <View className="h-7 w-7 items-center justify-center rounded-full" style={{ backgroundColor: colors.accent }}>
      <Text weight="black" className="text-xs" style={{ color: '#ffffff' }}>{value}</Text>
    </View>
  );
}

/** A number with its label, in a plain tile. */
export function StatTile({ Icon, label, value, note }: { Icon: LucideIcon; label: string; value: string; note?: string }) {
  return (
    <View className="rounded-2xl px-3 py-2.5" style={{ minWidth: '30%', flexGrow: 1, flexBasis: '30%', backgroundColor: colors.canvas }}>
      <View className="flex-row items-center gap-1"><Icon size={13} color={colors.muted} strokeWidth={2.4} /><Text weight="bold" className="text-[11px] text-muted">{label}</Text></View>
      <Text weight="black" className="mt-0.5 text-lg text-ink" style={{ fontVariant: ['tabular-nums'] }}>{value}</Text>
      {note ? <Text numberOfLines={2} className="text-[11px] text-muted">{note}</Text> : null}
    </View>
  );
}

/** A heading between cards, with the section's icon tile. */
export function SectionHeading({ Icon, title }: { Icon: LucideIcon; title: string }) {
  return (
    <View className="mt-2 flex-row items-center gap-2.5 px-1">
      <IconTile Icon={Icon} />
      <Text accessibilityRole="header" weight="black" className="flex-1 text-lg text-ink">{title}</Text>
    </View>
  );
}

/** The grader's overall comment: the first paragraph leads; the rest folds behind "Đọc tiếp". */
export function Summary({ text, title = 'Nhận xét chung' }: { text: string | null | undefined; title?: string }) {
  const [open, setOpen] = useState(false);
  const parts = (text ?? '').split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return null;
  const shown = open ? parts : parts.slice(0, 1);
  return (
    <View className="rounded-2xl px-3.5 py-3" style={{ backgroundColor: colors.canvas }}>
      <View className="flex-row items-center gap-1.5"><Quote size={14} color={colors.muted} /><Text weight="extrabold" className="text-[13px] text-muted">{title}</Text></View>
      {shown.map((part, index) => <Text key={index} className={`${index === 0 ? 'mt-1' : 'mt-3'} text-[15px] leading-6 text-ink`}>{part}</Text>)}
      {parts.length > 1 ? (
        <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={8} className="mt-1.5 min-h-9 flex-row items-center gap-1 self-start">
          <Text weight="bold" className="text-sm" style={{ color: colors.accentDeep }}>{open ? 'Thu gọn' : `Đọc tiếp (${parts.length - 1} đoạn)`}</Text>
          {open ? <ChevronUp size={16} color={colors.accentDeep} /> : <ChevronDown size={16} color={colors.accentDeep} />}
        </Pressable>
      ) : null}
    </View>
  );
}
