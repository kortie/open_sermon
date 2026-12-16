// QT (quiet time) questions for a selected passage, made on the device without AI.
// Two common questions are always the same; the passage question comes from the theme whose words
// appear most in the selected verses (ties: earlier theme first), or a general question.
// Theme words and question texts are screen strings and live in src/i18n (rule 16); this module
// only scores.

export interface QtTheme {
  id: string;
  /** Lower-case words or stems; a verse matches when it contains one. */
  words: readonly string[];
}

/** Id of the best-matching theme, or null when no theme word appears. */
export function pickQtTheme(verseTexts: readonly string[], themes: readonly QtTheme[]): string | null {
  const text = verseTexts.join('\n').toLowerCase();
  let best: string | null = null;
  let bestScore = 0;
  for (const theme of themes) {
    let score = 0;
    for (const w of theme.words) {
      const word = w.trim().toLowerCase();
      if (!word) continue;
      let i = text.indexOf(word);
      while (i !== -1) {
        score++;
        i = text.indexOf(word, i + word.length);
      }
    }
    if (score > bestScore) {
      best = theme.id;
      bestScore = score;
    }
  }
  return best;
}
