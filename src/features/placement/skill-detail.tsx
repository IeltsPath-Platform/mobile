import { GraduationCap } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { StatusBarStrip } from '@/src/components/ui/band-status-bar';
import { Text } from '@/src/components/ui/text';
import { AiResultReportPanel } from '@/src/features/ai-report/report-panel';
import { SkillBand } from '@/src/features/practice/components/skill-band';
import { criterionName } from '@/src/features/practice/model/review-marks';
import { parseSpeakingResult } from '@/src/features/practice/model/speaking-result-view';
import { SpeakingResultDetail } from '@/src/features/practice/speaking/result/speaking-result-screen';
import { WritingResultDetail } from '@/src/features/practice/writing/result/writing-result-detail';
import { colors } from '@/src/theme';

import { gradedByTeacher, gradedEssay, hasNoSpeaking, isSilentSpeaking, skillCeiling, type PlacementReportEssay, type PlacementResult, type PlacementTestGrades } from './api';
import { CriteriaCards, Overview } from './comment-blocks';
import { readEssayMarks, readSpeakingMarks } from './examiner-marks';
import { ExaminerEssayReview, ExaminerSpeakingReview, TeacherBadge } from './examiner-review';
import { SKILL_LABEL } from './model';
import { CRITERION_NAMES, SPEAKING_REVIEW } from './report';
import { skillBands } from './report-sections';
import { useTestGrades } from './use-test-grades';

const SPEAKING_CRITERIA: Record<string, string> = { FC: 'Fluency & Coherence', LR: 'Lexical Resource', GRA: 'Grammatical Range & Accuracy', PR: 'Pronunciation' };
const PADDING = 16;

const taskName = (essay: PlacementReportEssay, index: number) => (essay.task === 'TASK_1' ? 'Task 1' : essay.task === 'TASK_2' ? 'Task 2' : `Bài ${index + 1}`);

/**
 * The Writing or Speaking of a placement report on its own screen: the same detail as a practice result when the AI graded
 * it and Learning kept it, the teacher's marks when a teacher did, else the comments the result carries.
 */
export function PlacementSkillDetail({ result, skill, fallbackHref }: { result: PlacementResult; skill: 'WRITING' | 'SPEAKING'; fallbackHref: string }) {
  const scroll = useRef<ScrollViewInstance>(null);
  const bodyY = useRef(0);
  const [task, setTask] = useState(0);
  const grades = useTestGrades(result.attemptId);
  const band = skillBands(result).get(skill);
  const ceiling = skillCeiling(result, skill);
  const waitingTeacher = result.pendingExaminerSkills?.includes(skill) ?? false;
  const essays = skill === 'WRITING' ? result.sections.filter((section) => section.skill === 'WRITING').flatMap((section) => section.essays) : [];
  const essay = essays[task];
  const tint = skill === 'WRITING' ? colors.skill.writing : colors.skill.speaking;

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        <SkillBand color={tint} title={`${SKILL_LABEL[skill]}${band != null ? ` · band ${band.toFixed(1)}${ceiling != null ? '+' : ''}` : ''}`} subtitle="Kết quả kiểm tra trình độ" fallbackHref={fallbackHref} />
        {/* One essay at a time: a detailed grade is long and marks up its essay. */}
        {essays.length > 1 ? (
          <View className="mx-4 mt-4 flex-row rounded-2xl p-1" style={{ backgroundColor: colors.surfaceTint }}>
            {essays.map((entry, index) => {
              const selected = index === task;
              return (
                <Pressable key={index} onPress={() => setTask(index)} accessibilityRole="tab" accessibilityState={{ selected }} className="min-h-11 flex-1 items-center justify-center rounded-xl" style={{ backgroundColor: selected ? colors.surface : 'transparent' }}>
                  <Text weight="bold" className="text-sm" style={{ color: selected ? colors.ink : colors.muted }}>{taskName(entry, index)}{entry.band != null ? ` · ${entry.band.toFixed(1)}` : ''}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {/* Outside the measured view below: scrolling to the essay counts from the top of the detail. */}
        {ceiling != null ? <View className="px-4 pt-4"><EmptyNote text={`Đề này chỉ đo được tới band ${ceiling.toFixed(1)} nên band dừng ở mức đó, dù điểm từng tiêu chí có thể cao hơn. Hãy làm đề mức cao hơn để biết band chính xác.`} /></View> : null}
        <View style={{ padding: PADDING, gap: 14 }} onLayout={(event) => { bodyY.current = event.nativeEvent.layout.y; }}>
          {grades.isLoading ? <ActivityIndicator accessibilityLabel="Đang tải chi tiết" className="py-8" color={colors.accent} />
            : skill === 'SPEAKING' ? <SpeakingDetail result={result} grades={grades.data} waitingTeacher={waitingTeacher} />
              : essay ? <EssayDetail key={task} essay={essay} grades={grades.data} partial={result.partial} waitingTeacher={waitingTeacher} onScrollTo={(y) => scroll.current?.scrollTo({ y: bodyY.current + PADDING + y, animated: true })} />
                : <EmptyNote text="Phần này không có bài viết." />}
        </View>
      </ScrollView>
      <StatusBarStrip color={tint} />
    </View>
  );
}

/** `partial` is the result's flag: a submitted essay without a band then could not be graded, it is not still being graded. */
function EssayDetail({ essay, grades, partial, waitingTeacher, onScrollTo }: { essay: PlacementReportEssay; grades: PlacementTestGrades | undefined; partial: boolean; waitingTeacher: boolean; onScrollTo: (y: number) => void }) {
  if (!essay.submitted) return <EmptyNote text="Bạn nộp phần này mà chưa viết bài nên được tính 0 điểm. Lần sau hãy viết ít nhất vài đoạn để biết band Writing thật của mình." />;
  if (essay.band === null) return <EmptyNote text={waitingTeacher ? 'Bài viết này đang chờ giáo viên chấm. Band sẽ được cập nhật khi giáo viên chấm xong.' : partial ? 'Hệ thống chưa chấm được bài viết này nên bài không được tính vào band.' : 'Đang chấm, nhận xét sẽ có sau ít phút.'} />;
  const teacher = gradedByTeacher(essay);
  // `gradedBy` null means nobody is known to have graded it, so an AI detail must not be shown as its grade.
  const graded = teacher || essay.gradedBy === null ? null : gradedEssay(grades, essay);
  if (graded) {
    return <WritingResultDetail submission={graded.submission} submissionId={null} onScrollTo={onScrollTo} report={<AiResultReportPanel subjectType="ASSESSMENT_ESSAY" subjectId={graded.attemptItemId} />} />;
  }
  if (!essay.feedback) return <EmptyNote text="Bài đã có band nhưng chưa có nhận xét chi tiết." />;
  const marks = teacher ? readEssayMarks(essay.examiner) : null;
  return (
    <View>
      {teacher ? <View className="mb-3"><TeacherBadge /></View> : null}
      <Overview text={essay.feedback.summary} />
      {/* An examiner's criteria come keyed as in the human review (taskResponse…), the AI's as TR, CC… */}
      <CriteriaCards criteria={essay.feedback.criteria.map((criterion) => ({ code: criterion.code, name: CRITERION_NAMES[criterion.code] ?? criterionName(criterion.code), band: criterion.band, comment: criterion.comment }))} />
      {essay.feedback.focus.length ? (
        <View className="mt-5 rounded-2xl p-4" style={{ backgroundColor: colors.warmSoft }}>
          <View className="flex-row items-center gap-1.5"><GraduationCap size={16} color={colors.accentWarm} /><Text weight="extrabold" className="text-sm text-ink">Nên học tiếp</Text></View>
          {essay.feedback.focus.map((item, position) => (
            <View key={item} className="mt-2 flex-row gap-2">
              <Text weight="black" className="w-5 text-sm" style={{ color: colors.accentWarm }}>{position + 1}.</Text>
              <Text className="flex-1 text-sm leading-5 text-ink">{item}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {marks ? <ExaminerEssayReview marks={marks} /> : null}
    </View>
  );
}

function SpeakingDetail({ result, grades, waitingTeacher }: { result: PlacementResult; grades: PlacementTestGrades | undefined; waitingTeacher: boolean }) {
  const { attemptId } = result;
  const feedback = result.speakingFeedback ?? null;
  const teacher = gradedByTeacher(feedback);
  const report = <AiResultReportPanel subjectType="PLACEMENT_SPEAKING" subjectId={attemptId} />;
  const automatic = !waitingTeacher && !teacher && feedback?.gradedBy !== null && grades?.speaking?.status === 'GRADED' && grades.speaking.result;
  if (automatic) return <><SpeakingResultDetail view={parseSpeakingResult(automatic)} teacherChoice={false} />{report}</>;
  if (feedback) {
    const marks = teacher ? readSpeakingMarks(feedback.examiner) : null;
    return (
      <View>
        {teacher ? <View className="mb-3"><TeacherBadge /></View> : null}
        <Overview text={feedback.summary} />
        <CriteriaCards criteria={feedback.criteria.map((criterion) => ({ code: criterion.code, name: SPEAKING_CRITERIA[criterion.code] ?? criterion.code, band: criterion.band, comment: criterion.comment }))} />
        {marks ? <ExaminerSpeakingReview attemptId={attemptId} marks={marks} /> : null}
        {/* Only feedback the AI gave can be reported; a teacher's grade and the generic advice below cannot. */}
        {teacher ? null : <View className="mt-5">{report}</View>}
      </View>
    );
  }
  const note = waitingTeacher ? 'Bài nói đang chờ giáo viên chấm. Nhận xét và band sẽ được cập nhật khi giáo viên chấm xong. Trong lúc chờ, đây là những điểm người học ở trình độ này thường cần luyện:'
    : isSilentSpeaking(grades) ? 'Không nghe thấy giọng nói trong bản ghi của bạn nên phần này chưa có band. Hãy kiểm tra micro, nghe lại bản ghi trước khi nộp và làm lại bài kiểm tra. Trong lúc đó, đây là những điểm thường cần luyện:'
      : hasNoSpeaking(grades) && !skillBands(result).has('SPEAKING') ? 'Lượt này không có bản ghi bài nói nào để chấm nên Speaking chưa có band. Khi làm lại bài kiểm tra, hãy ghi âm câu trả lời. Đây là những điểm thường cần luyện:'
        : 'Bài nói chưa có nhận xét riêng. Đây là những điểm người học ở trình độ này thường cần luyện:';
  return (
    <View>
      <EmptyNote text={note} />
      <CriteriaCards title="Gợi ý theo tiêu chí" criteria={SPEAKING_REVIEW.map((row) => ({ code: row.criterion, name: row.criterion, band: null, comment: row.comment }))} />
    </View>
  );
}

function EmptyNote({ text }: { text: string }) {
  return <View className="rounded-2xl p-3.5" style={{ backgroundColor: colors.surfaceTint }}><Text className="text-sm leading-5 text-ink">{text}</Text></View>;
}
