// Search where every typed word must appear somewhere in the row's searchable columns (T1).

export function words(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

export function matches(query: string, searchable: (string | null | undefined)[]): boolean {
  const terms = words(query);
  if (terms.length === 0) return true;
  const haystack = searchable.filter(Boolean).map((s) => (s as string).toLowerCase());
  return terms.every((term) => haystack.some((text) => text.includes(term)));
}

export function search<T>(rows: T[], query: string, searchable: (row: T) => (string | null | undefined)[]): T[] {
  if (words(query).length === 0) return rows;
  return rows.filter((row) => matches(query, searchable(row)));
}
