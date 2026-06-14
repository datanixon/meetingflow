// Common words (and filler) that would otherwise dominate topic/concept extraction.
const STOPWORDS = new Set([
  'that', 'this', 'with', 'have', 'from', 'they', 'your', 'will', 'what', 'when',
  'then', 'than', 'were', 'been', 'their', 'would', 'there', 'about', 'which',
  'could', 'these', 'those', 'here', 'just', 'like', 'some', 'more', 'means',
  'very', 'also', 'into', 'over', 'only', 'well', 'them', 'because', 'really',
  'okay', 'yeah', 'going', 'want', 'need', 'think', 'know', 'right', 'sure',
  'gonna', 'kind', 'sort', 'thing', 'stuff', 'much', 'many', 'good', 'great',
]);

// Splits text into lowercased alphabetic words of length >= 4 that are not stopwords.
export function contentWords(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z]+/g) ?? [];
  return matches.filter(w => w.length >= 4 && !STOPWORDS.has(w));
}

// Capitalizes the first letter of a term for display labels.
export function cap(w: string): string {
  return w.charAt(0).toUpperCase() + w.slice(1);
}

// Truncates a display label to fit compact UI (legends, chips).
export function shortLabel(label: string): string {
  return label.length > 12 ? label.slice(0, 10) + '..' : label;
}
