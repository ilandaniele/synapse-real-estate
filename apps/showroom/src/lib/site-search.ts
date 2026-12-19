export interface SearchEntry {
  href: string;
  title: string;
  detail: string;
  text: string;
}

const MAX_RESULTS = 8;

export const normalizeSearch = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/** Entries whose title or text contain every word of the query, titles first. */
export function searchSite(entries: readonly SearchEntry[], query: string): SearchEntry[] {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const scored = entries
    .map((entry) => {
      const title = normalizeSearch(entry.title);
      const haystack = `${title} ${normalizeSearch(entry.detail)} ${normalizeSearch(entry.text)}`;
      if (!words.every((word) => haystack.includes(word))) return null;
      return { entry, score: words.filter((word) => title.includes(word)).length };
    })
    .filter((item) => item !== null);
  return scored.sort((a, b) => b.score - a.score).slice(0, MAX_RESULTS).map((item) => item.entry);
}
