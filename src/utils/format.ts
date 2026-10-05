/** Display-only formatting helpers (no money/date logic here). */

/** Initials for an avatar, e.g. "Ahmed Traders" -> "AT", "Bilal" -> "B". */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return '?';
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';
}

/** Pluralize a noun for simple counts, e.g. pluralize(1,'entry') -> "1 entry". */
export function countLabel(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
