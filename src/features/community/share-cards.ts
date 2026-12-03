import type { CommunityIconName } from './components/community-icon';
/** Wording and picture of each share card. The server sends only `code` and `value`; every sentence lives here. */
type CardCopy = { icon: CommunityIconName; sentence: (value: number) => string; fallbackValue: number | null };

const CARDS: Record<string, CardCopy> = {
  STREAK_7: { icon: 'flame', sentence: (n) => `Đã đạt chuỗi ${n} ngày học liên tiếp!`, fallbackValue: 7 },
  STREAK_30: { icon: 'flame', sentence: (n) => `Đã đạt chuỗi ${n} ngày học liên tiếp!`, fallbackValue: 30 },
  STREAK_100: { icon: 'flame', sentence: (n) => `Đã đạt chuỗi ${n} ngày học liên tiếp!`, fallbackValue: 100 },
  KP_MAINTAIN_10: { icon: 'target', sentence: (n) => `Đã nắm vững ${n} điểm kiến thức!`, fallbackValue: 10 },
  KP_MAINTAIN_50: { icon: 'target', sentence: (n) => `Đã nắm vững ${n} điểm kiến thức!`, fallbackValue: 50 },
  LEVEL_10: { icon: 'star', sentence: (n) => `Đã lên cấp ${n}!`, fallbackValue: 10 },
  QUESTS_30: { icon: 'check', sentence: (n) => `Đã hoàn thành ${n} nhiệm vụ hằng ngày!`, fallbackValue: 30 },
  FIRST_TOPIC_TEST: { icon: 'paper', sentence: () => 'Đã hoàn thành bài thi chủ đề đầu tiên!', fallbackValue: null },
  COURSE_PASSED: { icon: 'cap', sentence: () => 'Đã hoàn thành một khóa học!', fallbackValue: null },
};

const UNKNOWN_SENTENCE = 'Đạt thành tích mới!';
const UNKNOWN_ICON: CommunityIconName = 'trophy';

export type ShareCardView = { icon: CommunityIconName; sentence: string; bigNumber: string | null };

/** Everything a row needs to draw a card; an unknown code (a badge added after this app shipped) still renders. */
export function describeShare(share: { code: string; value: number | null } | null | undefined): ShareCardView {
  const card = share ? CARDS[share.code] : undefined;
  if (!card) return { icon: UNKNOWN_ICON, sentence: UNKNOWN_SENTENCE, bigNumber: null };
  const value = share?.value ?? card.fallbackValue;
  const showsNumber = card.fallbackValue !== null;
  return { icon: card.icon, sentence: card.sentence(value ?? 0), bigNumber: showsNumber && value !== null ? String(value) : null };
}

/** Text sent to other apps when a learner shares a card, written in the first person. */
export function shareMessage(sentence: string) {
  const own = sentence.startsWith('Đã ') ? `Mình đã ${sentence.slice(3)}` : `Mình ${sentence.charAt(0).toLowerCase()}${sentence.slice(1)}`;
  return `${own} Cùng học IELTS với mình trên IELTSPath nhé!`;
}
