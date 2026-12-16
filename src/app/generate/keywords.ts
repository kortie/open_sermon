// Default keywords of the Reflection Draft (from the persona's emphases).
import { defaultPersona, type Persona } from '../../core/persona';
import { t } from '../../i18n';

/**
 * Default keywords of the Reflection Draft: words close to the persona's emphases (i18n
 * generate.emphasis_keywords), taken one per emphasis in turn, at most 5. No persona → the default one.
 */
export function emphasisKeywords(persona: Persona | null): string[] {
  const lists = (persona ?? defaultPersona('default', '')).emphasis.map((e) =>
    t(`generate.emphasis_keywords.${e}`)
      .split(',')
      .map((w) => w.trim())
      .filter(Boolean),
  );
  const out: string[] = [];
  for (let i = 0; out.length < 5 && lists.some((l) => i < l.length); i++)
    for (const l of lists) {
      const w = l[i];
      if (w && !out.includes(w) && out.length < 5) out.push(w);
    }
  return out;
}
