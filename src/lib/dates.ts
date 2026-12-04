/** A date as Vietnamese learners read it, e.g. "6/11/2026"; empty when there is no valid moment. */
export function dateText(iso: string | null | undefined) {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('vi-VN') : '';
}

/** Date and time to the minute, e.g. "21:30, 6/11/2026"; empty when there is no valid moment. */
export function dateTimeText(iso: string | null | undefined) {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${time}, ${date.toLocaleDateString('vi-VN')}`;
}
