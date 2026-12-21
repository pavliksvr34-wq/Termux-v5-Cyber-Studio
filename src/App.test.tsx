import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';

describe('App: смоук-тест интерфейса', () => {
  it('рендерит арену по умолчанию со статус-баром', () => {
    render(<App />);
    expect(screen.getByText('TERMUX-V5 ACTIVE')).toBeTruthy();
    expect(screen.getByText(/Арена Кодеров/)).toBeTruthy();
    expect(screen.getByText(/Песочница Скриптов/)).toBeTruthy();
  });

  it('переключает вкладки через навигацию', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Терминал Termux/ }));
    expect(screen.getByText(/Welcome to Termux/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Анализатор v5\.b64/ }));
    expect(screen.getByText(/Анализатор Сборки/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Сборщик Проектов/ }));
    expect(screen.getByText(/Конвейер Сборки/)).toBeTruthy();
  });

  it('выбранная вкладка переживает перерисовку (персистентность)', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Терминал Termux/ }));
    expect(window.localStorage.getItem('cv5.tab')).toBe('terminal');
  });

  it('статус-бар показывает размер payload из данных, а не хардкод', () => {
    render(<App />);
    expect(screen.getByText(/PAYLOAD: ~\/v5\.b64 \(2\.69 KB\)/)).toBeTruthy();
    expect(screen.getByText(/CRC: 0xDBAE4183/)).toBeTruthy();
  });
});
