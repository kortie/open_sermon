import { describe, expect, it } from 'vitest';
import { pickQtTheme } from '../../../src/core/meditation';

const THEMES = [
  { id: 'love', words: ['사랑', 'love'] },
  { id: 'faith', words: ['믿', 'faith', 'believe'] },
  { id: 'fear', words: ['두려', 'afraid'] },
];

describe('pickQtTheme', () => {
  it('picks the theme with the most matches', () => {
    expect(pickQtTheme(['하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 저를 믿는 자마다'], THEMES)).toBe('love');
    expect(pickQtTheme(['믿음은 바라는 것들의 실상이요', '믿음으로 모든 것을'], THEMES)).toBe('faith');
  });

  it('breaks ties by theme order', () => {
    expect(pickQtTheme(['사랑하고 믿으라'], THEMES)).toBe('love');
  });

  it('ignores case in English', () => {
    expect(pickQtTheme(['Be not AFRAID, only Believe; be not afraid'], THEMES)).toBe('fear');
  });

  it('returns null without any theme word', () => {
    expect(pickQtTheme(['태초에 하나님이 천지를 창조하시니라'], THEMES)).toBeNull();
    expect(pickQtTheme([], THEMES)).toBeNull();
  });

  it('skips empty words', () => {
    expect(pickQtTheme(['아무 말'], [{ id: 'x', words: ['', ' '] }])).toBeNull();
  });
});
