import { router } from 'expo-router';
import { BookOpen, Check, ChevronRight, Flag, GraduationCap, Headphones, Map as MapIcon, Mic, PenLine, Target, TrendingUp, X, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { Sheet } from '@/src/components/ui/sheet';
import { openOnWeb, WEB_APP_URL } from '@/src/features/practice/api/learning-links';
import { colors } from '@/src/theme';

import { gradedByTeacher, hasNoSpeaking, isSilentSpeaking, skillCeiling, type CourseSummary, type LearningGoal, type PlacementReportSection, type PlacementResult, type PlacementSkill } from './api';
import { SKILL_LABEL } from './model';
import { useTestGrades } from './use-test-grades';
import { bandTone, daysUntil, feasibility, formatExamMonth, hoursPerWeek, skillHighlights, TONE_LABEL, type BandTone } from './report';

export const SKILLS: PlacementSkill[] = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];

/** Each skill's icon, colour (the same as on the practice tabs) and practice catalog. Read at render: colours follow the theme. */
function skillMeta(skill: PlacementSkill): { Icon: LucideIcon; color: string; catalog: string } {
  switch (skill) {
    case 'LISTENING': return { Icon: Headphones, color: colors.skill.listening, catalog: '/practice/catalog/listening' };
    case 'READING': return { Icon: BookOpen, color: colors.skill.reading, catalog: '/practice/catalog/reading' };
    case 'WRITING': return { Icon: PenLine, color: colors.skill.writing, catalog: '/practice/catalog/writing' };
    default: return { Icon: Mic, color: colors.skill.speaking, catalog: '/practice/catalog/speaking' };
  }
}

/** The colours of a band's tone; the tone is always written out too, never shown by colour alone. */
export function toneColors(tone: BandTone) {
  if (tone === 'good') return { tint: colors.success, soft: colors.successSoft };
  if (tone === 'fair') return { tint: colors.warning, soft: colors.warmSoft };
  return { tint: colors.danger, soft: colors.dangerSoft };
}

/** The band of each skill: the grade when there is one, else the mean of the graded essays (graded after the overall band). */
export function skillBands(result: PlacementResult) {
  const bands = new Map(result.skills.map((entry) => [entry.skill, entry.band]));
  if (!bands.has('WRITING')) {
    const essays = result.sections.flatMap((section) => section.essays).map((essay) => essay.band).filter((band): band is number => band != null);
    if (essays.length) bands.set('WRITING', essays.reduce((sum, band) => sum + band, 0) / essays.length);
  }
  return bands;
}

/* ---------- Shared pieces ---------- */

/** A titled block of the report: a small heading over a card. */
export function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View className="mt-7">
      <View className="mb-2.5 flex-row items-end justify-between gap-3 px-1">
        <Text accessibilityRole="header" weight="black" className="text-lg text-ink">{title}</Text>
        {note ? <Text className="text-xs text-muted">{note}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function CardBox({ children, padded = true }: { children: ReactNode; padded?: boolean }) {
  return (
    <View className={`overflow-hidden rounded-3xl bg-surface ${padded ? 'p-4' : ''}`} style={{ borderWidth: 1.5, borderColor: colors.line, borderBottomWidth: 3.5, borderBottomColor: colors.edge }}>
      {children}
    </View>
  );
}

function IconTile({ Icon, color, soft, size = 40 }: { Icon: LucideIcon; color: string; soft?: string; size?: number }) {
  return (
    <View className="items-center justify-center rounded-2xl" style={{ width: size, height: size, backgroundColor: soft ?? color }}>
      <Icon size={size * 0.5} color={soft ? color : '#ffffff'} />
    </View>
  );
}

/** A list row; without onPress it is plain information, with no chevron and nothing to tap. */
function Row({ Icon, tint, soft, title, detail, trailing, onPress, last = false }: { Icon: LucideIcon; tint: string; soft: string; title: string; detail?: string; trailing?: ReactNode; onPress?: () => void; last?: boolean }) {
  const content = (
    <>
      <IconTile Icon={Icon} color={tint} soft={soft} />
      <View className="flex-1">
        <Text weight="bold" className="text-[15px] text-ink">{title}</Text>
        {detail ? <Text className="mt-0.5 text-[13px] text-muted" numberOfLines={2}>{detail}</Text> : null}
      </View>
      {trailing}
      {onPress ? <ChevronRight size={18} color={colors.muted} /> : null}
    </>
  );
  const className = 'min-h-16 flex-row items-center gap-3 px-4 py-3';
  const style = last ? undefined : { borderBottomWidth: 1, borderBottomColor: colors.line };
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" className={`${className} active:bg-canvas`} style={style}>{content}</Pressable>
  ) : (
    <View className={className} style={style}>{content}</View>
  );
}

/** A status label: a coloured dot and dark text, readable on any background. */
function Pill({ label, tint, soft }: { label: string; tint: string; soft: string }) {
  return (
    <View className="flex-row items-center gap-1.5 rounded-full px-2.5 py-1" style={{ backgroundColor: soft }}>
      <View className="h-2 w-2 rounded-full" style={{ backgroundColor: tint }} />
      <Text weight="bold" className="text-xs text-ink">{label}</Text>
    </View>
  );
}

/* ---------- Highlights ---------- */

/** The strongest skill to keep and the weakest to start with, with a way straight to its practice. */
export function Highlights({ bands }: { bands: Map<PlacementSkill, number> }) {
  const found = skillHighlights(bands, SKILLS);
  if (!found) return null;
  const weak = skillMeta(found.weakest.skill);
  const strong = skillMeta(found.strongest.skill);
  return (
    <View className="mt-5 gap-3">
      <View className="rounded-3xl p-4" style={{ backgroundColor: colors.warmSoft, borderWidth: 1.5, borderColor: colors.line }}>
        <View className="flex-row items-center gap-3">
          <IconTile Icon={weak.Icon} color={weak.color} />
          <View className="flex-1">
            <Text weight="bold" className="text-xs uppercase tracking-wider text-muted">Nên ưu tiên trước</Text>
            <Text weight="black" className="text-lg text-ink">{SKILL_LABEL[found.weakest.skill]} · band {found.weakest.band.toFixed(1)}</Text>
          </View>
        </View>
        <Text className="mt-2 text-sm leading-5 text-ink">Đây là kỹ năng thấp nhất của bạn. Nâng nó lên là cách nhanh nhất để tăng band tổng.</Text>
        <View className="mt-3"><Button label={`Luyện ${SKILL_LABEL[found.weakest.skill]} ngay`} onPress={() => router.push(weak.catalog as never)} /></View>
      </View>
      <View className="flex-row items-center gap-3 rounded-3xl p-4" style={{ backgroundColor: colors.successSoft, borderWidth: 1.5, borderColor: colors.line }}>
        <IconTile Icon={strong.Icon} color={strong.color} size={36} />
        <View className="flex-1">
          <Text weight="bold" className="text-xs uppercase tracking-wider text-muted">Điểm mạnh</Text>
          <Text weight="extrabold" className="text-[15px] text-ink">{SKILL_LABEL[found.strongest.skill]} · band {found.strongest.band.toFixed(1)}</Text>
        </View>
      </View>
    </View>
  );
}

/* ---------- The four skills ---------- */

/**
 * One row per skill: its icon and colour, a bar out of band 9 (with the target band marked when there is a goal), the band,
 * and what was answered. A row opens that skill's details. Ungraded skills say so instead of showing 0.
 */
export function SkillBoard({ result, bands, targetBand, attemptId }: { result: PlacementResult; bands: Map<PlacementSkill, number>; targetBand: number | null; attemptId: string }) {
  const [openSkill, setOpenSkill] = useState<PlacementSkill | null>(null);
  const sectionsOf = (skill: PlacementSkill) => result.sections.filter((section) => section.skill === skill);
  const present = (skill: PlacementSkill) => result.sections.some((section) => section.skill === skill);

  const grades = useTestGrades(attemptId, present('SPEAKING') || present('WRITING'));
  // The detail of an essay or a spoken answer is long and links to other screens, so it has a screen of its own.
  const open = (skill: PlacementSkill) => {
    if (skill === 'WRITING' || skill === 'SPEAKING') router.push({ pathname: '/placement/[attemptId]/detail', params: { attemptId, skill } } as never);
    else setOpenSkill(skill);
  };

  const detail = (skill: PlacementSkill) => {
    if (skill === 'WRITING') {
      const essays = sectionsOf(skill).flatMap((section) => section.essays);
      if (!essays.length) return 'Không có bài';
      return essays.every((essay) => !essay.submitted) ? 'Chưa viết bài' : `${essays.length} bài viết · xem nhận xét`;
    }
    if (skill === 'SPEAKING') return result.speakingFeedback ? (gradedByTeacher(result.speakingFeedback) ? 'Giáo viên đã chấm · xem nhận xét' : 'Xem nhận xét chi tiết') : isSilentSpeaking(grades.data) ? 'Không nghe thấy giọng nói' : hasNoSpeaking(grades.data) && !bands.has(skill) ? 'Không có bản ghi để chấm' : 'Gợi ý luyện tập';
    const questions = sectionsOf(skill).flatMap((section) => section.questions);
    return `Đúng ${questions.filter((question) => question.correct).length}/${questions.length} câu`;
  };

  return (
    <Section title="Band từng kỹ năng" note={targetBand != null ? `Vạch: mục tiêu ${targetBand.toFixed(1)}` : 'Thang 0 – 9'}>
      <CardBox padded={false}>
        {SKILLS.map((skill, index) => {
          const band = bands.get(skill);
          const meta = skillMeta(skill);
          const openable = present(skill);
          const tone = band == null ? null : bandTone(band);
          const shown = band == null ? '–' : `${band.toFixed(1)}${skillCeiling(result, skill) != null ? '+' : ''}`;
          const spoken = `${SKILL_LABEL[skill]}: ${band == null ? 'chưa chấm' : `band ${shown}, ${TONE_LABEL[tone!]}`}. ${openable ? detail(skill) : ''}`;
          return (
            <Pressable
              key={skill}
              disabled={!openable}
              onPress={() => open(skill)}
              accessibilityRole="button"
              accessibilityLabel={spoken}
              accessibilityHint={openable ? 'Mở chi tiết kỹ năng' : undefined}
              className="px-4 py-3.5 active:bg-canvas"
              style={index === SKILLS.length - 1 ? undefined : { borderBottomWidth: 1, borderBottomColor: colors.line }}>
              <View className="flex-row items-center gap-3">
                <IconTile Icon={meta.Icon} color={meta.color} />
                <View className="flex-1">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text weight="extrabold" className="text-[15px] text-ink">{SKILL_LABEL[skill]}</Text>
                    <Text weight="black" className="text-xl" style={{ color: band == null ? colors.muted : colors.ink, fontVariant: ['tabular-nums'] }}>{shown}</Text>
                  </View>
                  <View className="mt-1.5 h-2.5 justify-center">
                    <View className="h-2.5 overflow-hidden rounded-full" style={{ backgroundColor: colors.surfaceTint }}>
                      {band != null ? <View className="h-full rounded-full" style={{ width: `${Math.max(3, (band / 9) * 100)}%`, backgroundColor: meta.color }} /> : null}
                    </View>
                    {targetBand != null ? <View pointerEvents="none" style={{ position: 'absolute', left: `${(Math.min(targetBand, 9) / 9) * 100}%`, top: -3, width: 2.5, height: 16, borderRadius: 2, backgroundColor: colors.ink, marginLeft: -1 }} /> : null}
                  </View>
                  <View className="mt-1.5 flex-row items-center gap-2">
                    <Text className="flex-1 text-xs text-muted" numberOfLines={1}>{openable ? detail(skill) : 'Không có trong đề'}</Text>
                    {tone ? <Text weight="bold" className="text-xs" style={{ color: toneColors(tone).tint }}>{TONE_LABEL[tone]}</Text> : <Text className="text-xs text-muted">Chưa chấm</Text>}
                  </View>
                </View>
                {openable ? <ChevronRight size={18} color={colors.muted} /> : null}
              </View>
            </Pressable>
          );
        })}
      </CardBox>
      {result.ceiling != null && result.skills.some((entry) => entry.atCeiling) ? (
        <Text className="mt-2 px-1 text-xs leading-5 text-muted">Dấu + nghĩa là bạn đạt mức cao nhất đề này đo được ({result.ceiling.toFixed(1)}). Trình độ thật của bạn có thể cao hơn.</Text>
      ) : null}

      <Sheet visible={openSkill !== null} title={openSkill ? `${SKILL_LABEL[openSkill]}${bands.get(openSkill) != null ? ` · band ${bands.get(openSkill)!.toFixed(1)}` : ''}` : ''} subtitle={openSkill ? detail(openSkill) : undefined} onClose={() => setOpenSkill(null)}>
        {openSkill ? <QuestionsDetail sections={sectionsOf(openSkill)} /> : null}
      </Sheet>
    </Section>
  );
}

/* ---------- Goal ---------- */

export function GoalRow({ overall, goal, onSetGoal }: { overall: number; goal: LearningGoal | null; onSetGoal: () => void }) {
  const [open, setOpen] = useState(false);
  const plan = feasibility(overall, goal);
  const days = goal ? daysUntil(goal.examDate) : null;
  const pill = plan.tone === 'done' ? <Pill label="Đã đạt" tint={colors.success} soft={colors.successSoft} />
    : plan.tone === 'tight' ? <Pill label="Khá gấp" tint={colors.warning} soft={colors.warmSoft} />
      : plan.tone === 'ok' ? <Pill label="Kịp" tint={colors.success} soft={colors.successSoft} /> : null;

  return (
    <Section title="Mục tiêu">
      <CardBox padded={false}>
        {goal ? (
          <Row
            Icon={Target}
            tint={colors.accentDeep}
            soft={colors.accentSoft}
            title={`Band ${goal.targetBand.toFixed(1)}`}
            detail={`${days === null ? formatExamMonth(goal.examDate) : `Còn ${days} ngày`} · ${hoursPerWeek(goal.availableMinutesPerDay)} giờ/tuần`}
            trailing={pill}
            onPress={() => setOpen(true)}
            last
          />
        ) : (
          <Row Icon={Flag} tint={colors.accentDeep} soft={colors.accentSoft} title="Đặt mục tiêu band" detail="Để biết bạn cần học bao lâu" onPress={onSetGoal} last />
        )}
      </CardBox>

      <Sheet visible={open} title="Bạn có kịp mục tiêu?" onClose={() => setOpen(false)} footer={<Button variant="secondary" label="Sửa mục tiêu" onPress={() => { setOpen(false); onSetGoal(); }} />}>
        <Text className="text-[15px] leading-6 text-ink">{plan.text}</Text>
        <Callout Icon={TrendingUp} tint={colors.accentDeep} soft={colors.accentSoft} title="Gợi ý" text={plan.tip} />
      </Sheet>
    </Section>
  );
}

/* ---------- Skill details ---------- */

function QuestionsDetail({ sections }: { sections: PlacementReportSection[] }) {
  const [onlyWrong, setOnlyWrong] = useState(true);
  // Each part numbers its questions from 1, so a question is told apart by its part as well.
  const all = sections.flatMap((section, part) => section.questions.map((question) => ({ ...question, key: `${part}-${question.number}`, part })));
  const wrong = all.filter((question) => !question.correct).length;
  return (
    <View className="pb-2">
      <View className="mb-3 flex-row rounded-xl p-1" style={{ backgroundColor: colors.surfaceTint }}>
        {[{ value: true, label: `Câu sai (${wrong})` }, { value: false, label: `Tất cả (${all.length})` }].map((tab) => (
          <Pressable key={tab.label} onPress={() => setOnlyWrong(tab.value)} accessibilityRole="tab" accessibilityState={{ selected: onlyWrong === tab.value }}
            className="min-h-10 flex-1 items-center justify-center rounded-lg" style={{ backgroundColor: onlyWrong === tab.value ? colors.surface : 'transparent' }}>
            <Text weight="bold" className="text-sm" style={{ color: onlyWrong === tab.value ? colors.ink : colors.muted }}>{tab.label}</Text>
          </Pressable>
        ))}
      </View>
      {all.filter((question) => !onlyWrong || !question.correct).map((question, index, shown) => (
        <View key={question.key}>
        {sections.length > 1 && (index === 0 || shown[index - 1].part !== question.part) ? (
          <Text weight="bold" className="mt-3 text-xs uppercase tracking-wider text-muted">Phần {question.part + 1}</Text>
        ) : null}
        <View className="flex-row gap-3 py-3" style={{ borderBottomWidth: 1, borderBottomColor: colors.line }}>
          <View className="mt-0.5 h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: question.correct ? colors.successSoft : colors.dangerSoft }}>
            {question.correct ? <Check size={14} color={colors.success} strokeWidth={3} /> : <X size={14} color={colors.danger} strokeWidth={3} />}
          </View>
          <View className="flex-1">
            <Text className="text-[15px] leading-6 text-ink"><Text weight="bold">{question.number}. </Text>{question.prompt}</Text>
            <Text className="mt-1 text-[13px] leading-5" style={{ color: question.correct ? colors.success : colors.danger }}>
              {question.learnerAnswer ? `Bạn trả lời: ${question.learnerAnswer}` : 'Bạn bỏ trống'}
            </Text>
            {!question.correct ? <Text weight="bold" className="text-[13px] leading-5 text-ink">Đáp án: {question.correctAnswer ?? '–'}</Text> : null}
            {!question.correct && question.explanation ? <Text className="mt-1 text-[13px] leading-5 text-muted">{question.explanation}</Text> : null}
          </View>
        </View>
        </View>
      ))}
      {onlyWrong && wrong === 0 ? <Text className="py-6 text-center text-sm text-muted">Bạn không sai câu nào.</Text> : null}
    </View>
  );
}

function Callout({ Icon, tint, soft, title, text }: { Icon: LucideIcon; tint: string; soft: string; title: string; text: string }) {
  return (
    <View className="mt-4 rounded-2xl p-3.5" style={{ backgroundColor: soft }}>
      <View className="flex-row items-center gap-1.5"><Icon size={16} color={tint} /><Text weight="extrabold" className="text-sm text-ink">{title}</Text></View>
      <Text className="mt-1 text-[15px] leading-6 text-ink">{text}</Text>
    </View>
  );
}

/* ---------- Courses ---------- */

export function CourseRow({ courses }: { courses: CourseSummary[] }) {
  const [open, setOpen] = useState(false);
  if (!courses.length) return null;
  const sorted = [...courses].sort((a, b) => a.bandLevel - b.bandLevel);
  const recommended = sorted.find((course) => course.recommended) ?? sorted[0];
  // Courses are studied on the website; without its address in this build a course is information, not a link.
  const openCourse = (course: CourseSummary) => { void openOnWeb(`/learn/courses/${course.courseId}`); };
  const courseDetail = `Band ${Number(recommended.bandLevel).toFixed(1)} · ${recommended.topicCount} chủ đề${WEB_APP_URL ? '' : ' · học trên website'}`;

  return (
    <Section title="Nên học tiếp">
      <CardBox padded={false}>
        <Row Icon={GraduationCap} tint={colors.success} soft={colors.successSoft} title={recommended.name} detail={courseDetail} onPress={WEB_APP_URL ? () => openCourse(recommended) : undefined}
          trailing={<Pill label="Hợp với bạn" tint={colors.success} soft={colors.successSoft} />} />
        <Row Icon={MapIcon} tint={colors.accentDeep} soft={colors.accentSoft} title="Xem cả lộ trình" detail={`${sorted.length} khóa từ band ${Number(sorted[0].bandLevel).toFixed(1)}`} onPress={() => setOpen(true)} last />
      </CardBox>

      <Sheet visible={open} title="Lộ trình khóa học" subtitle={WEB_APP_URL ? undefined : 'Học các khóa này trên website IELTSPath.'} onClose={() => setOpen(false)}>
        {sorted.map((course) => (
          <Pressable key={course.courseId} disabled={!WEB_APP_URL} onPress={() => openCourse(course)} className="flex-row items-center gap-3 py-3 active:opacity-70" style={{ borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <Text weight="black" className="w-10 text-[15px]" style={{ color: course.recommended ? colors.accentDeep : colors.muted }}>{Number(course.bandLevel).toFixed(1)}</Text>
            <View className="flex-1">
              <Text weight="bold" className="text-[15px] text-ink">{course.name}</Text>
              <Text className="text-[13px] text-muted">{course.topicCount} chủ đề</Text>
            </View>
            {course.recommended ? <Pill label="Hợp với bạn" tint={colors.success} soft={colors.successSoft} /> : null}
          </Pressable>
        ))}
      </Sheet>
    </Section>
  );
}
