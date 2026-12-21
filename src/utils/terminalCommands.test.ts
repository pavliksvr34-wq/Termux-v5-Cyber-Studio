import { describe, it, expect } from 'vitest';
import { executeCommand, formatSandboxOutput, type CommandContext } from './terminalCommands';

function makeCtx(overrides: Partial<CommandContext> = {}): CommandContext {
  let seq = 0;
  return {
    installedPkgs: ['bash', 'nodejs'],
    isHtopActive: false,
    makeId: () => `id-${++seq}`,
    ...overrides
  };
}

function run(cmd: string, overrides: Partial<CommandContext> = {}) {
  return executeCommand(cmd, makeCtx(overrides));
}

describe('terminalCommands: диспетчеризация', () => {
  it('пустая команда не даёт ни строк, ни эффектов', () => {
    const res = run('   ');
    expect(res.lines).toHaveLength(0);
    expect(res.effects).toHaveLength(0);
    expect(res.clearScreen).toBe(false);
    expect(res.sandbox).toBeNull();
  });

  it('input-строка содержит введённую команду, id уникальны', () => {
    const res = run('echo hi');
    expect(res.lines[0]).toMatchObject({ type: 'input', content: 'echo hi' });
    const ids = res.lines.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('неизвестная команда даёт ошибку и звук', () => {
    const res = run('foobar');
    expect(res.lines[1].type).toBe('error');
    expect(res.lines[1].content).toContain('command not found: foobar');
    expect(res.effects).toContainEqual({ type: 'sound', name: 'error' });
  });

  it('help выводит список команд', () => {
    const res = run('help');
    expect(res.lines[1].content).toContain('ДОСТУПНЫЕ КОМАНДЫ TERMUX');
    expect(res.lines[1].content).toContain('изолированной песочнице');
  });

  it('clear очищает экран (компонент сбрасывает лог целиком)', () => {
    const res = run('clear');
    expect(res.clearScreen).toBe(true);
    // контракт: input-строка возвращается, но TerminalView при clearScreen
    // вызывает setLines([]) и не добавляет ничего
    expect(res.lines[0]).toMatchObject({ type: 'input', content: 'clear' });
  });

  it('cat без операнда и с несуществующим файлом', () => {
    expect(run('cat').lines[1].content).toBe('cat: missing operand');
    expect(run('cat /etc/passwd').lines[1].content).toBe('cat: /etc/passwd: No such file or directory');
  });

  it('cat ~/v5.b64 выводит payload, c head — первые 10 строк', () => {
    expect(run('cat ~/v5.b64').lines[1].content.startsWith('001')).toBe(true);
    const head = run('cat ~/v5.b64 | head').lines[1].content;
    expect(head).toContain('еще 40 чанков');
    expect(head.split('\n')).toHaveLength(11);
  });

  it('pkg install добавляет пакет (дедупликация) и играет success', () => {
    const res = run('pkg install clang');
    expect(res.effects).toContainEqual({ type: 'installPkg', pkg: 'clang' });
    expect(res.effects).toContainEqual({ type: 'sound', name: 'success' });
    expect(res.lines[1].content).toContain("Success! Пакет 'clang'");

    const res2 = run('pkg install clang', { installedPkgs: ['clang'] });
    expect(res2.effects).toContainEqual({ type: 'installPkg', pkg: 'clang' });
  });

  it('pkg list показывает установленные пакеты из контекста', () => {
    const res = run('pkg list', { installedPkgs: ['bash', 'git'] });
    expect(res.lines[1].content).toBe('Установленные пакеты: bash, git');
  });

  it('htop включает монитор, q выключает его только при активном htop', () => {
    const on = run('htop');
    expect(on.effects).toContainEqual({ type: 'setHtop', active: true });

    const off = run('q', { isHtopActive: true });
    expect(off.effects).toContainEqual({ type: 'setHtop', active: false });
    expect(off.lines[1].content).toBe('htop завершен.');

    const idle = run('q', { isHtopActive: false });
    expect(idle.effects).not.toContainEqual({ type: 'setHtop', active: false });
    expect(idle.lines[1].content).toBe('Нечего завершать.');
  });

  it('node -e и python -c порождают запрос к песочнице с очищенным кодом', () => {
    const node = run('node -e "Math.sqrt(256) * 10"');
    expect(node.sandbox).toEqual({ code: 'Math.sqrt(256) * 10', language: 'javascript' });
    expect(node.lines).toHaveLength(1);

    const py = run("python -c 'print(42 ** 2)'");
    expect(py.sandbox).toEqual({ code: 'print(42 ** 2)', language: 'javascript' });

    const info = run('node');
    expect(info.sandbox).toBeNull();
    expect(info.lines[1].content).toContain('Node.js');
  });

  it('arena/build/inspect переключают вкладки', () => {
    expect(run('arena').effects).toContainEqual({ type: 'switchTab', tab: 'arena' });
    expect(run('build').effects).toContainEqual({ type: 'switchTab', tab: 'build' });
    expect(run('inspect').effects).toContainEqual({ type: 'switchTab', tab: 'inspect' });
  });

  it('cmatrix запускает оверлей', () => {
    expect(run('cmatrix').effects).toContainEqual({ type: 'runCMatrix' });
  });

  it('стандартные утилиты отвечают как в симуляции Termux', () => {
    expect(run('pwd').lines[1].content).toBe('/data/data/com.termux/files/home');
    expect(run('whoami').lines[1].content).toBe('u0_a248');
    expect(run('uname').lines[1].content).toContain('Linux localhost');
    expect(run('echo hello world').lines[1].content).toBe('hello world');
    expect(run('ls').lines[1].content).toContain('v5.b64');
    expect(run('date').lines[1].content.length).toBeGreaterThan(0);
  });

  it('neofetch учитывает количество пакетов из контекста', () => {
    const res = run('neofetch', { installedPkgs: ['a', 'b', 'c'] });
    expect(res.lines[1].content).toContain('Packages: 3');
  });

  it('команды всегда несут звуковой эффект enter', () => {
    expect(run('ls').effects[0]).toEqual({ type: 'sound', name: 'enter' });
  });
});

describe('formatSandboxOutput', () => {
  it('ошибка оформляется как SandboxError', () => {
    expect(formatSandboxOutput({ ok: false, value: '', logs: [], error: 'boom' })).toBe(
      'SandboxError: boom'
    );
  });

  it('логи и значение объединяются', () => {
    expect(
      formatSandboxOutput({ ok: true, value: '16', logs: ['hi', 'there'] })
    ).toBe('hi\nthere\n16');
  });

  it('пустой результат помечается явно', () => {
    expect(formatSandboxOutput({ ok: true, value: '', logs: [] })).toBe(
      '(выполнено, вывода нет)'
    );
  });
});
