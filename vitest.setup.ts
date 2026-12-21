import { afterEach, beforeEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// jsdom не реализует scrollIntoView — используется TerminalView
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// Автоочистка RTL (глобальные тесты) + изоляция localStorage между тестами
afterEach(() => {
  cleanup();
});

beforeEach(() => {
  window.localStorage.clear();
});
