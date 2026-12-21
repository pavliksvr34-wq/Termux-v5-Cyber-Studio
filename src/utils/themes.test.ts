import { describe, it, expect } from 'vitest';
import { THEMES } from './themes';
import type { ThemeId } from '../types';

const COLOR_FIELDS = [
  'bg',
  'surface',
  'surfaceHover',
  'border',
  'accent',
  'accentHover',
  'text',
  'textMuted',
  'prompt',
  'codeBg'
] as const;

describe('themes', () => {
  it('содержит ровно 6 тем, совпадающих с типом ThemeId', () => {
    const ids = Object.keys(THEMES).sort();
    expect(ids).toHaveLength(6);
    expect(ids).toEqual([...(Object.keys(THEMES) as ThemeId[])].sort());
  });

  it('id внутри темы совпадает с ключом записи', () => {
    for (const [key, theme] of Object.entries(THEMES)) {
      expect(theme.id).toBe(key);
    }
  });

  it('все цветовые поля — валидные hex-строки', () => {
    for (const [key, theme] of Object.entries(THEMES)) {
      for (const field of COLOR_FIELDS) {
        expect(theme[field], `${key}.${field}`).toMatch(/^#[0-9a-fA-F]{3,8}$/);
      }
      expect(theme.glow, `${key}.glow`).toMatch(/^rgba?\(/);
      expect(theme.name.length, `${key}.name`).toBeGreaterThan(0);
    }
  });

  it('названия тем уникальны', () => {
    const names = Object.values(THEMES).map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
