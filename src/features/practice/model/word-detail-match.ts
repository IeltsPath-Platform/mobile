/** Picks the catalog item whose lemma equals the looked-up lemma (case-insensitive); the search may return near matches. */
export function findWordIdByLemma(items: readonly { id: string; lemma: string }[], lemma: string): string | null {
  const key = lemma.trim().toLocaleLowerCase();
  if (!key) return null;
  return items.find((item) => item.lemma.trim().toLocaleLowerCase() === key)?.id ?? null;
}
