import { afterEach, describe, expect, it } from 'vitest';
import { emphasisKeywords } from '../../../src/app/generate/keywords';
import { qtQuestions } from '../../../src/app/viewer/qtQuestions';
import { defaultPersona } from '../../../src/core/persona';
import { setLanguage } from '../../../src/i18n';
import ko from '../../../src/i18n/ko.json';
import en from '../../../src/i18n/en.json';

afterEach(() => setLanguage('ko'));

describe('draft keywords from the persona emphases', () => {
  it('uses the emphasis words, one per emphasis in turn, at most 5', () => {
    const p = { ...defaultPersona('p', 'x'), emphasis: ['grace', 'community'] as const };
    expect(emphasisKeywords({ ...p, emphasis: [...p.emphasis] })).toEqual(['은혜', '공동체', '감사', '사랑', '용서']);
  });

  it('falls back to the default persona (grace) and follows the language', () => {
    expect(emphasisKeywords(null)).toEqual(['은혜', '감사', '용서']);
    setLanguage('en');
    expect(emphasisKeywords(null)).toEqual(['grace', 'gratitude', 'forgiveness']);
  });

  it('every emphasis code has keywords in both languages, single words only', () => {
    for (const dict of [ko, en])
      for (const [code, words] of Object.entries(dict.generate.emphasis_keywords)) {
        const list = words.split(',').map((w) => w.trim());
        expect(list.length, code).toBeGreaterThan(0);
        for (const w of list) expect(w, code).toMatch(/^\S+$/);
      }
  });
});

describe('QT questions', () => {
  it('always has the two common questions and a passage question from the verses', () => {
    const q = qtQuestions('요 3:16', ['하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니']);
    expect(q.common).toEqual([ko.qt.common_1, ko.qt.common_2]);
    expect(q.passage).toBe(ko.qt.themes.love.question);
  });

  it('uses the general question with the reference when no theme matches', () => {
    const q = qtQuestions('창 1:1', ['태초에 하나님이 천지를 창조하시니라']);
    expect(q.passage).toBe(ko.qt.fallback.replace('{ref}', '창 1:1'));
  });

  it('works in English', () => {
    setLanguage('en');
    const q = qtQuestions('Ps 23:4', ['I will fear no evil: for thou art with me']);
    expect(q.passage).toBe(en.qt.themes.fear.question);
  });
});
