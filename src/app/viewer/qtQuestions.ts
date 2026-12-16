// QT questions for the selected verses: two common questions and one passage question chosen on the
// device from the verse text (core/meditation). All texts come from i18n (rule 16).
import { pickQtTheme, type QtTheme } from '../../core/meditation';
import { t } from '../../i18n';

const THEME_IDS = ['love', 'faith', 'fear', 'prayer', 'repent', 'praise', 'promise', 'obey'] as const;

export interface QtQuestions {
  common: string[];
  passage: string;
}

export function qtQuestions(reference: string, verseTexts: readonly string[]): QtQuestions {
  const themes: QtTheme[] = THEME_IDS.map((id) => ({ id, words: t(`qt.themes.${id}.words`).split(',') }));
  const theme = pickQtTheme(verseTexts, themes);
  return {
    common: [t('qt.common_1'), t('qt.common_2')],
    passage: theme ? t(`qt.themes.${theme}.question`) : t('qt.fallback', { ref: reference }),
  };
}
