import { describe, it, expect } from 'vitest';
import { QUIZ_QUESTIONS, SPRINT_TASKS } from './arenaContent';
import { sprintGain } from '../utils/arenaScoring';

describe('викторина: инварианты контента', () => {
  it('4 вопроса с уникальными id', () => {
    expect(QUIZ_QUESTIONS).toHaveLength(4);
    expect(new Set(QUIZ_QUESTIONS.map((q) => q.id)).size).toBe(4);
  });

  it('correctIndex указывает на существующий вариант', () => {
    for (const q of QUIZ_QUESTIONS) {
      expect(q.options.length, `вопрос ${q.id}`).toBeGreaterThanOrEqual(2);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.options.length);
    }
  });

  it('каждый вопрос имеет объяснение и известный уровень сложности', () => {
    const difficulties = ['Легкий', 'Средний', 'Хардкор'];
    for (const q of QUIZ_QUESTIONS) {
      expect(q.explanation.length).toBeGreaterThan(10);
      expect(difficulties).toContain(q.difficulty);
    }
  });
});

describe('спринт: инварианты контента', () => {
  it('4 задачи, корректный индекс ответа', () => {
    expect(SPRINT_TASKS).toHaveLength(4);
    for (const t of SPRINT_TASKS) {
      expect(t.options.length).toBeGreaterThanOrEqual(2);
      expect(t.correct).toBeGreaterThanOrEqual(0);
      expect(t.correct).toBeLessThan(t.options.length);
    }
  });
});

describe('sprintGain', () => {
  it('базовые очки растут со стриком', () => {
    expect(sprintGain(0)).toBe(100);
    expect(sprintGain(1)).toBe(200);
    expect(sprintGain(4)).toBe(500);
  });
});
