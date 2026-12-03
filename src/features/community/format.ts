import type { PublicProfile } from './api';

/** Short relative time for feed rows: "Vừa xong", "5 phút", "22 tiếng", "3 ngày", then a date. */
export function timeAgo(value: string) {
  const date = new Date(value);
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return 'Vừa xong';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} phút`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} tiếng`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)} ngày`;
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function totalReactions(counts?: Record<string, number> | null) {
  return Object.values(counts ?? {}).reduce((sum, count) => sum + count, 0);
}

/** "An và nhiều người khác đã thích"; null when nobody (visible to the viewer) reacted. */
export function reactorsLine(reactors: PublicProfile[] | undefined, total: number) {
  const first = reactors?.[0];
  if (!first || total <= 0) return null;
  return `${first.displayName}${total > 1 ? ' và nhiều người khác' : ''} đã thích`;
}

/** Flattens paged posts and drops repeats that appear when pages shift between fetches. */
export function dedupePosts<T extends { id: string }>(pages: { content: T[] }[] | undefined): T[] {
  const seen = new Set<string>();
  return (pages?.flatMap((page) => page.content) ?? []).filter((post) => {
    if (seen.has(post.id)) return false;
    seen.add(post.id);
    return true;
  });
}
