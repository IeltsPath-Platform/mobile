import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { CheckCircle2, Flag, Hourglass, XCircle } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { FormAlert } from '@/src/components/ui/form-alert';
import { Text } from '@/src/components/ui/text';
import { TextField } from '@/src/components/ui/text-field';
import { ApiError } from '@/src/lib/api-client';
import { safeErrorMessage } from '@/src/lib/error-message';
import { haptics } from '@/src/lib/haptics';
import { colors } from '@/src/theme';

import {
  createAiResultReport,
  getAiResultReport,
  type AiResultReport,
  type AiResultReportReason,
  type AiResultSubjectType,
} from '../api/ai-result-reports';
import { NOTE_MAX, REPORT_REASONS, noteProblem, reasonLabel, reportOutcome, type ReportTone } from '../model/ai-report-view';
import { Sheet } from './sheet';

export const aiReportKey = (subjectType: AiResultSubjectType, subjectId: string) => ['practice', 'ai-report', subjectType, subjectId] as const;
export const AI_REPORTS_LIST_KEY = ['practice', 'ai-reports', 'mine'] as const;

// Read on each render: `colors` follows the light or dark theme, so a table built at load would keep the light values.
const toneLook = (tone: ReportTone): { Icon: typeof Hourglass; color: string; soft: string } => {
  if (tone === 'done') return { Icon: CheckCircle2, color: colors.success, soft: colors.successSoft };
  if (tone === 'stop') return { Icon: XCircle, color: colors.danger, soft: colors.dangerSoft };
  return { Icon: Hourglass, color: colors.accentWarm, soft: colors.warmSoft };
};

/**
 * Lets the learner report an AI-graded result (Google Play asks apps to offer this for AI content) and then shows what the
 * examiner decided. Shown under a graded Writing or Speaking result.
 */
export function AiResultReportPanel({ subjectType, subjectId }: { subjectType: AiResultSubjectType; subjectId: string }) {
  const [open, setOpen] = useState(false);
  const report = useQuery({
    queryKey: aiReportKey(subjectType, subjectId),
    queryFn: ({ signal }) => getAiResultReport(subjectType, subjectId, signal),
    enabled: Boolean(subjectId),
  });
  // A failed read must not hide the result above it, and a report cannot be offered without knowing there is none.
  if (report.isPending || report.isError) return null;
  if (report.data) return <ReportStatus report={report.data} />;
  return (
    <View className="gap-3 rounded-3xl bg-surface p-4" style={{ borderWidth: 2, borderColor: colors.line }}>
      <View className="flex-row items-center gap-2">
        <Flag size={18} color={colors.muted} />
        <Text weight="extrabold" className="flex-1 text-base text-ink">Kết quả AI chấm chưa đúng?</Text>
      </View>
      {/* An essay of a test is graded for free, so there is nothing to refund. */}
      <Text className="text-sm leading-5 text-muted">{subjectType === 'ASSESSMENT_ESSAY' ? 'Gửi báo cáo để giáo viên xem lại kết quả này.' : 'Gửi báo cáo để giáo viên xem lại. Nếu báo cáo đúng, bạn được hoàn point của lần chấm này.'}</Text>
      <Button label="Báo cáo kết quả" variant="secondary" icon={<Flag size={16} color={colors.accentDeep} />} onPress={() => setOpen(true)} />
      <ReportSheet visible={open} onClose={() => setOpen(false)} subjectType={subjectType} subjectId={subjectId} />
    </View>
  );
}

function ReportStatus({ report }: { report: AiResultReport }) {
  const outcome = reportOutcome(report);
  const { Icon, color, soft } = toneLook(outcome.tone);
  return (
    <View className="gap-2 rounded-3xl p-4" style={{ backgroundColor: soft }}>
      <View className="flex-row items-center gap-2">
        <Icon size={18} color={color} />
        <Text weight="extrabold" className="flex-1 text-base text-ink">{outcome.title}</Text>
      </View>
      <Text className="text-sm leading-5 text-ink">{outcome.text}</Text>
      <Text className="text-xs text-muted">Lý do bạn báo cáo: {reasonLabel(report.reason)}</Text>
      {report.resolutionNote ? <Text className="text-sm leading-5 text-ink"><Text weight="bold">Giáo viên trả lời: </Text>{report.resolutionNote}</Text> : null}
      <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/practice/history', params: { tab: 'reports' } } as never)} className="min-h-11 justify-center self-start">
        <Text weight="bold" className="text-sm" style={{ color: colors.accentDeep }}>Xem tất cả báo cáo của bạn</Text>
      </Pressable>
    </View>
  );
}

function ReportSheet({ visible, onClose, subjectType, subjectId }: { visible: boolean; onClose: () => void; subjectType: AiResultSubjectType; subjectId: string }) {
  const client = useQueryClient();
  const [reason, setReason] = useState<AiResultReportReason | null>(null);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const send = useMutation({
    mutationFn: () => createAiResultReport({ subjectType, subjectId, reason: reason!, note: note.trim() || undefined }),
    onSuccess: (created) => {
      haptics.success();
      client.setQueryData(aiReportKey(subjectType, subjectId), created);
      void client.invalidateQueries({ queryKey: AI_REPORTS_LIST_KEY });
      onClose();
    },
    onError: (cause) => {
      haptics.error();
      // Sent before from another device: show that report instead of an error.
      if (cause instanceof ApiError && cause.code === 'AI_RESULT_ALREADY_REPORTED') {
        void client.invalidateQueries({ queryKey: aiReportKey(subjectType, subjectId) });
        onClose();
      }
    },
  });
  const problem = noteProblem(reason, note);
  const submit = () => {
    setTried(true);
    if (problem || send.isPending) return;
    send.mutate();
  };
  const close = () => {
    if (send.isPending) return;
    send.reset();
    setTried(false);
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      dismissable={!send.isPending}
      title="Báo cáo kết quả AI chấm"
      subtitle="Mỗi kết quả chỉ báo cáo được một lần."
      footer={(
        <>
          {send.error ? <FormAlert message={safeErrorMessage(send.error, 'Chưa gửi được báo cáo. Vui lòng thử lại.')} /> : null}
          <Button label="Gửi báo cáo" loading={send.isPending} loadingLabel="Đang gửi…" onPress={submit} />
          <Button label="Hủy" variant="ghost" disabled={send.isPending} onPress={close} />
        </>
      )}>
      <View className="gap-2">
        {tried && !reason ? <Text weight="bold" className="text-sm" style={{ color: colors.danger }}>{problem}</Text> : null}
        {REPORT_REASONS.map((item) => {
          const picked = reason === item.value;
          return (
            <Pressable
              key={item.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: picked }}
              onPress={() => { haptics.select(); setReason(item.value); }}
              className="min-h-14 flex-row items-center gap-3 rounded-2xl px-4 py-3"
              style={{ borderWidth: 2, borderColor: picked ? colors.accent : colors.line, backgroundColor: picked ? colors.accentSoft : colors.surface }}>
              <View className="h-5 w-5 items-center justify-center rounded-full" style={{ borderWidth: 2, borderColor: picked ? colors.accent : colors.muted }}>
                {picked ? <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.accent }} /> : null}
              </View>
              <View className="flex-1">
                <Text weight="bold" className="text-sm text-ink">{item.label}</Text>
                <Text className="text-xs text-muted">{item.hint}</Text>
              </View>
            </Pressable>
          );
        })}
        <View className="mt-2">
          <TextField
            label={reason === 'OTHER' ? 'Ghi chú (bắt buộc)' : 'Ghi chú (không bắt buộc)'}
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={NOTE_MAX}
            placeholder="Ví dụ: câu được đánh dấu sai ngữ pháp nhưng thật ra đúng."
            hint={`${note.length}/${NOTE_MAX} ký tự`}
            error={tried && reason && problem ? problem : undefined}
            style={{ minHeight: 96, textAlignVertical: 'top' }}
          />
        </View>
      </View>
    </Sheet>
  );
}
