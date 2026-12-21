import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StrictMode } from 'react';
import { TerminalView } from './TerminalView';
import { THEMES } from '../utils/themes';
import type { AppTab } from '../types';

interface SetupProps {
  initialCommand?: { text: string; nonce: number } | null;
}

function makeProps(props: SetupProps = {}) {
  return {
    theme: THEMES.termux,
    onRunCMatrix: vi.fn(),
    onSwitchTab: vi.fn<(tab: AppTab) => void>(),
    initialCommand: props.initialCommand ?? null,
    onCommandConsumed: vi.fn()
  };
}

const getInput = () => screen.getByRole('textbox') as HTMLInputElement;

describe('TerminalView', () => {
  it('рендерит баннер и принимает команды', () => {
    render(<TerminalView {...makeProps()} />);
    expect(screen.getByText(/Welcome to Termux/)).toBeTruthy();

    fireEvent.change(getInput(), { target: { value: 'echo hello world' } });
    fireEvent.keyDown(getInput(), { key: 'Enter' });
    expect(screen.getByText('hello world')).toBeTruthy();
  });

  it('help открывается по кнопке в заголовке', () => {
    render(<TerminalView {...makeProps()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Справка по командам' }));
    expect(screen.getByText(/ДОСТУПНЫЕ КОМАНДЫ TERMUX/)).toBeTruthy();
  });

  it('неизвестная команда даёт ошибку', () => {
    render(<TerminalView {...makeProps()} />);
    fireEvent.change(getInput(), { target: { value: 'nosuchcmd' } });
    fireEvent.keyDown(getInput(), { key: 'Enter' });
    expect(screen.getByText(/command not found: nosuchcmd/)).toBeTruthy();
  });

  it('CTRL+C (липкий модификатор) печатает ^C и очищает ввод', () => {
    render(<TerminalView {...makeProps()} />);
    fireEvent.click(screen.getByRole('button', { name: 'CTRL' }));
    fireEvent.change(getInput(), { target: { value: 'half-typed' } });
    fireEvent.keyDown(getInput(), { key: 'c' });
    expect(screen.getByText('^C')).toBeTruthy();
    expect(getInput().value).toBe('');
  });

  it('кнопка CTRL не вставляет текст в командную строку (регресс ALT/CTRL)', () => {
    render(<TerminalView {...makeProps()} />);
    fireEvent.click(screen.getByRole('button', { name: 'CTRL' }));
    fireEvent.click(screen.getByRole('button', { name: 'CTRL' }));
    expect(getInput().value).toBe('');
    expect(screen.queryByText(/command not found: CTRL/)).toBeNull();
  });

  it('подстановка команды выполняется один раз даже в StrictMode', () => {
    const props = makeProps({ initialCommand: { text: 'pwd', nonce: 1 } });
    render(
      <StrictMode>
        <TerminalView {...props} />
      </StrictMode>
    );
    expect(screen.getByText('/data/data/com.termux/files/home')).toBeTruthy();
    expect(screen.getAllByText('/data/data/com.termux/files/home')).toHaveLength(1);
    expect(props.onCommandConsumed).toHaveBeenCalledTimes(1);
  });

  it('возврат на вкладку с той же nonce не выполняет команду повторно', () => {
    const props = makeProps({ initialCommand: { text: 'pwd', nonce: 1 } });
    const { rerender } = render(<TerminalView {...props} />);
    expect(screen.getAllByText('/data/data/com.termux/files/home')).toHaveLength(1);

    // имитация возврата на вкладку: то же initialCommand
    const again = makeProps({ initialCommand: { text: 'pwd', nonce: 1 } });
    rerender(<TerminalView {...again} />);
    expect(screen.getAllByText('/data/data/com.termux/files/home')).toHaveLength(1);
    expect(again.onCommandConsumed).not.toHaveBeenCalled();
  });

  it('новая nonce выполняет команду заново', () => {
    const props = makeProps({ initialCommand: { text: 'whoami', nonce: 1 } });
    const { rerender } = render(<TerminalView {...props} />);
    const next = makeProps({ initialCommand: { text: 'whoami', nonce: 2 } });
    rerender(<TerminalView {...next} />);
    expect(screen.getAllByText('u0_a248')).toHaveLength(2);
    expect(next.onCommandConsumed).toHaveBeenCalledTimes(1);
  });
});
