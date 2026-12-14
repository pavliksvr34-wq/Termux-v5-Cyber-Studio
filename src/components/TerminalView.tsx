import React, { useState, useRef, useEffect } from 'react';
import { TerminalLine, ThemeConfig, ProcessItem } from '../types';
import { sounds } from '../utils/audio';
import { RAW_PAYLOAD_STRING } from '../data/userPayload';
import {
  Terminal as TerminalIcon,
  Maximize2,
  Minimize2,
  Trash2,
  Play,
  HelpCircle
} from 'lucide-react';

interface TerminalViewProps {
  theme: ThemeConfig;
  onRunCMatrix: () => void;
  onSwitchTab: (tabId: string) => void;
  initialCommand?: string;
}

export const TerminalView: React.FC<TerminalViewProps> = ({
  theme,
  onRunCMatrix,
  onSwitchTab,
  initialCommand
}) => {
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 'banner',
      type: 'system',
      content: `Welcome to Termux (v0.118.3 Web Edition)
Subsystem: Android 14 (Linux 6.1.43-android14-arm64)
Built via: Termux CLI Toolchain & Vite 7
Type 'help' to view available commands.
`
    },
    {
      id: 'init-hint',
      type: 'output',
      content: `Файл ~/v5.b64 обнаружен в домашней директории (2692 байта, bzip2).
Попробуйте: 'cat ~/v5.b64' или 'bzip2 -dc ~/v5.b64' или 'neofetch'`
    }
  ]);

  const [inputVal, setInputVal] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const [isHtopActive, setIsHtopActive] = useState<boolean>(false);
  const [installedPkgs, setInstalledPkgs] = useState<string[]>([
    'bash', 'coreutils', 'bzip2', 'tar', 'openssl', 'nodejs', 'git', 'termux-tools'
  ]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [lines, isHtopActive]);

  useEffect(() => {
    if (initialCommand) {
      handleExecuteCommand(initialCommand);
    }
  }, [initialCommand]);

  // Handle Htop live process updating
  const [processes, setProcesses] = useState<ProcessItem[]>([
    { pid: 1420, user: 'u0_a248', cpu: 14.2, mem: 4.8, time: '0:14.22', command: 'node /data/data/com.termux/files/usr/bin/vite' },
    { pid: 1425, user: 'u0_a248', cpu: 8.5, mem: 3.1, time: '0:08.11', command: 'bash (termux-interactive-session)' },
    { pid: 1530, user: 'u0_a248', cpu: 32.1, mem: 6.4, time: '0:21.05', command: 'bzip2 -9 (v5.b64 engine worker)' },
    { pid: 1612, user: 'u0_a248', cpu: 2.1, mem: 1.2, time: '0:02.40', command: 'htop' }
  ]);

  useEffect(() => {
    if (!isHtopActive) return;
    const interval = setInterval(() => {
      setProcesses((prev) =>
        prev.map((p) => ({
          ...p,
          cpu: Math.max(1, +(p.cpu + (Math.random() * 4 - 2)).toFixed(1)),
          mem: Math.max(0.5, +(p.mem + (Math.random() * 0.4 - 0.2)).toFixed(1))
        }))
      );
    }, 1200);
    return () => clearInterval(interval);
  }, [isHtopActive]);

  const handleExecuteCommand = (rawCmd: string) => {
    const cmd = rawCmd.trim();
    if (!cmd) return;

    sounds.playCommandEnter();

    // add to history
    setHistory((prev) => [...prev, cmd]);
    setHistoryIdx(-1);

    const inputLine: TerminalLine = {
      id: `in-${Date.now()}`,
      type: 'input',
      content: cmd,
      timestamp: new Date().toLocaleTimeString()
    };

    const args = cmd.split(' ');
    const root = args[0].toLowerCase();

    const newLines: TerminalLine[] = [inputLine];

    switch (root) {
      case 'clear':
      case 'cls':
        setLines([]);
        setInputVal('');
        return;

      case 'help':
      case '?':
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'output',
          content: `★ ДОСТУПНЫЕ КОМАНДЫ TERMUX:
--------------------------------------------------------------
• cat ~/v5.b64            - Показать переданные чанки архива v5
• bzip2 -dc ~/v5.b64      - Декодировать и проверить CRC потока v5.b64
• neofetch                - Системный отчет Termux & Android
• cmatrix                 - Запустить интерактивную анимацию Матрицы
• htop / top              - Монитор процессов и нагрузка памяти
• pkg install <pkg>       - Установить пакет (python, clang, rust, cmatrix)
• pkg list                - Список установленных пакетов
• node -e "<code>"        - Запуск JavaScript выражений
• python -c "<code>"      - Запуск Python/Math выражений
• arena                   - Перейти в арену дуэлей «Кто Лучше»
• build                   - Открыть сборщик проектов Termux
• inspect                 - Открыть бинарный инспектор чанков
• ls / pwd / uname / date - Стандартные утилиты POSIX
• clear                   - Очистить экран терминала
--------------------------------------------------------------`
        });
        break;

      case 'cat':
        if (args.includes('~/v5.b64') || args.includes('v5.b64')) {
          if (args.includes('head') || cmd.includes('head')) {
            const first10 = RAW_PAYLOAD_STRING.split('\n').slice(0, 10).join('\n');
            newLines.push({
              id: `out-${Date.now()}`,
              type: 'output',
              content: `${first10}\n... [еще 40 чанков, используйте 'inspect' для полного разбора]`
            });
          } else {
            newLines.push({
              id: `out-${Date.now()}`,
              type: 'output',
              content: RAW_PAYLOAD_STRING
            });
          }
        } else if (args[1]) {
          newLines.push({
            id: `out-${Date.now()}`,
            type: 'output',
            content: `cat: ${args[1]}: No such file or directory`
          });
        } else {
          newLines.push({
            id: `out-${Date.now()}`,
            type: 'output',
            content: 'cat: missing operand'
          });
        }
        break;

      case 'bzip2':
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'success',
          content: `[+] Анализ потока bzip2 ~/v5.b64:
- Заголовок контейнера: BZh9 (900k блок) -> OK
- Блочная магия Пи: 0x314159265359 (1AY&SY) -> OK
- Контрольная сумма: 0xDBAE4183 -> OK
- Декодировано Хаффманом: 4156 символов (BWT 9240 байт)
- Статус: Обнаружен исходный код с UTF-8 кириллицей и C/JS синтаксисом.
- Замечание: Поток обрезан на 50 чанке (буфер Termux).
Готов к компиляции в модуле 'build'!`
        });
        break;

      case 'neofetch':
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'output',
          content: `       _             u0_a248@localhost
      | |            -----------------
  _  _| |_ _   _     OS: Termux / Android 14 (Linux 6.1 aarch64)
 / _(_   _) | | |    Host: Snapdragon 8 Gen 3 Mobile Virtualized
| (_) | |_| |_| |    Kernel: 6.1.43-termux-pro-v5
 \\___/ \\__)_____/    Uptime: 4 days, 18 hours, 32 mins
                     Packages: ${installedPkgs.length} (pkg/dpkg/npm)
                     Shell: bash 5.2.26
                     Terminal: termux-web-v5-pty
                     CPU: Cortex-X4 @ 3.30GHz (8 cores)
                     Memory: 1140MiB / 8192MiB
                     Project: v5.b64 Assembly Challenge`
        });
        break;

      case 'cmatrix':
        onRunCMatrix();
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'system',
          content: '[cmatrix запущен в фоновом режиме. Нажмите ESC для выхода]'
        });
        break;

      case 'htop':
      case 'top':
        setIsHtopActive(true);
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'system',
          content: '[HTOP активен. Введите "q" или нажмите кнопку CLR для выхода]'
        });
        break;

      case 'q':
        if (isHtopActive) {
          setIsHtopActive(false);
          newLines.push({
            id: `out-${Date.now()}`,
            type: 'system',
            content: 'htop завершен.'
          });
        } else {
          newLines.push({
            id: `out-${Date.now()}`,
            type: 'output',
            content: 'Нечего завершать.'
          });
        }
        break;

      case 'pkg':
        if (args[1] === 'install') {
          const pkgName = args[2] || 'app';
          if (!installedPkgs.includes(pkgName)) {
            setInstalledPkgs((prev) => [...prev, pkgName]);
          }
          sounds.playSuccess();
          newLines.push({
            id: `out-${Date.now()}`,
            type: 'success',
            content: `Updating database...
Fetching https://packages.termux.dev/apt/termux-main ...
Unpacking ${pkgName} (v2.1.4-arm64)...
Setting up ${pkgName}...
Success! Пакет '${pkgName}' готов к использованию.`
          });
        } else if (args[1] === 'list') {
          newLines.push({
            id: `out-${Date.now()}`,
            type: 'output',
            content: `Установленные пакеты: ${installedPkgs.join(', ')}`
          });
        } else {
          newLines.push({
            id: `out-${Date.now()}`,
            type: 'output',
            content: "Использование: pkg install <name> | pkg list | pkg update"
          });
        }
        break;

      case 'node':
        if (args[1] === '-e' || args[1] === '-p') {
          const code = args.slice(2).join(' ').replace(/^["']|["']$/g, '');
          try {
            // safe evaluation for math / basic expressions
            const fn = new Function(`return (${code})`);
            const res = fn();
            newLines.push({
              id: `out-${Date.now()}`,
              type: 'output',
              content: String(res)
            });
          } catch (err: any) {
            sounds.playError();
            newLines.push({
              id: `out-${Date.now()}`,
              type: 'error',
              content: `EvalError: ${err.message}`
            });
          }
        } else {
          newLines.push({
            id: `out-${Date.now()}`,
            type: 'output',
            content: 'Node.js v22.14.0 (Termux build). Используйте: node -e "Math.sqrt(256) * 10"'
          });
        }
        break;

      case 'python':
      case 'python3':
        if (args[1] === '-c') {
          const code = args.slice(2).join(' ').replace(/^["']|["']$/g, '');
          try {
            // simple safe eval emulation
            const sanitized = code.replace(/print\((.*)\)/, '$1');
            const fn = new Function(`return (${sanitized})`);
            const res = fn();
            newLines.push({
              id: `out-${Date.now()}`,
              type: 'output',
              content: String(res)
            });
          } catch (err: any) {
            sounds.playError();
            newLines.push({
              id: `out-${Date.now()}`,
              type: 'error',
              content: `SyntaxError: ${err.message}`
            });
          }
        } else {
          newLines.push({
            id: `out-${Date.now()}`,
            type: 'output',
            content: 'Python 3.12.3 (Termux aarch64). Используйте: python -c "print(42 ** 2)"'
          });
        }
        break;

      case 'arena':
        onSwitchTab('arena');
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'success',
          content: 'Переход в арену битв «Кто Лучше»...'
        });
        break;

      case 'build':
        onSwitchTab('build');
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'success',
          content: 'Переход в Сборщик Проектов Termux...'
        });
        break;

      case 'inspect':
        onSwitchTab('inspect');
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'success',
          content: 'Переход в Анализатор чанков v5.b64...'
        });
        break;

      case 'ls':
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'output',
          content: 'v5.b64  package.json  src/  dist/  Makefile  README.md  .bashrc'
        });
        break;

      case 'pwd':
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'output',
          content: '/data/data/com.termux/files/home'
        });
        break;

      case 'whoami':
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'output',
          content: 'u0_a248'
        });
        break;

      case 'uname':
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'output',
          content: 'Linux localhost 6.1.43-android14-arm64 #1 SMP PREEMPT aarch64 GNU/Linux'
        });
        break;

      case 'date':
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'output',
          content: new Date().toString()
        });
        break;

      case 'echo':
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'output',
          content: args.slice(1).join(' ')
        });
        break;

      default:
        sounds.playError();
        newLines.push({
          id: `out-${Date.now()}`,
          type: 'error',
          content: `termux: command not found: ${root}. Введите 'help' для списка доступных команд.`
        });
        break;
    }

    setLines((prev) => [...prev, ...newLines]);
    setInputVal('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleExecuteCommand(inputVal);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length > 0) {
        const nextIdx = historyIdx < history.length - 1 ? historyIdx + 1 : historyIdx;
        setHistoryIdx(nextIdx);
        setInputVal(history[history.length - 1 - nextIdx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx > 0) {
        const nextIdx = historyIdx - 1;
        setHistoryIdx(nextIdx);
        setInputVal(history[history.length - 1 - nextIdx]);
      } else if (historyIdx === 0) {
        setHistoryIdx(-1);
        setInputVal('');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      // Auto-complete suggestions
      const candidates = ['cat ~/v5.b64', 'bzip2 -dc ~/v5.b64', 'neofetch', 'cmatrix', 'htop', 'help', 'clear', 'arena', 'build', 'pkg install '];
      const match = candidates.find((c) => c.startsWith(inputVal.trim()));
      if (match) {
        setInputVal(match);
      }
    } else {
      sounds.playKeyClick();
    }
  };

  // Helper buttons handler
  const handleHelperButton = (btn: string) => {
    sounds.playKeyClick();
    if (btn === 'ESC') {
      if (isHtopActive) setIsHtopActive(false);
      setInputVal('');
    } else if (btn === 'TAB') {
      const candidates = ['cat ~/v5.b64', 'bzip2 -dc ~/v5.b64', 'neofetch', 'cmatrix', 'htop', 'help', 'build', 'arena'];
      const match = candidates.find((c) => c.startsWith(inputVal.trim()));
      if (match) setInputVal(match);
    } else if (btn === 'CLR') {
      setLines([]);
      setIsHtopActive(false);
    } else if (btn === '▲') {
      if (history.length > 0) {
        const nextIdx = historyIdx < history.length - 1 ? historyIdx + 1 : historyIdx;
        setHistoryIdx(nextIdx);
        setInputVal(history[history.length - 1 - nextIdx]);
      }
    } else if (btn === '▼') {
      if (historyIdx > 0) {
        const nextIdx = historyIdx - 1;
        setHistoryIdx(nextIdx);
        setInputVal(history[history.length - 1 - nextIdx]);
      } else if (historyIdx === 0) {
        setHistoryIdx(-1);
        setInputVal('');
      }
    } else {
      setInputVal((prev) => prev + btn);
    }
    inputRef.current?.focus();
  };

  return (
    <div
      className={`flex flex-col rounded-2xl border transition-all duration-300 overflow-hidden shadow-2xl scanline-effect ${
        isFullscreen ? 'fixed inset-2 z-50 rounded-none' : 'h-[620px]'
      }`}
      style={{
        backgroundColor: theme.bg,
        borderColor: theme.border,
        boxShadow: `0 0 30px ${theme.glow}`
      }}
    >
      {/* Terminal Title Bar */}
      <div
        className="flex items-center justify-between px-4 py-3 border-b select-none"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border
        }}
      >
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 mr-2">
            <span className="h-3 w-3 rounded-full bg-red-500/80 inline-block hover:opacity-100 cursor-pointer" onClick={() => setLines([])} />
            <span className="h-3 w-3 rounded-full bg-yellow-500/80 inline-block hover:opacity-100 cursor-pointer" />
            <span className="h-3 w-3 rounded-full bg-green-500/80 inline-block hover:opacity-100 cursor-pointer" onClick={() => setIsFullscreen(!isFullscreen)} />
          </div>
          <TerminalIcon className="h-4 w-4" style={{ color: theme.accent }} />
          <span className="text-xs font-mono font-semibold" style={{ color: theme.text }}>
            termux: u0_a248@localhost (~/v5.b64)
          </span>
          <span className="hidden sm:inline-block rounded px-1.5 py-0.5 text-[10px] font-mono bg-zinc-800 text-zinc-400">
            ARM64-v8a
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => handleExecuteCommand('help')}
            title="Справка"
            className="p-1.5 rounded hover:bg-zinc-800/60 text-zinc-400 hover:text-white transition-colors"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          <button
            onClick={() => setLines([])}
            title="Очистить"
            className="p-1.5 rounded hover:bg-zinc-800/60 text-zinc-400 hover:text-white transition-colors"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            title={isFullscreen ? 'Свернуть' : 'Развернуть'}
            className="p-1.5 rounded hover:bg-zinc-800/60 text-zinc-400 hover:text-white transition-colors"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Terminal Body */}
      <div
        className="flex-1 overflow-y-auto p-4 font-mono text-xs sm:text-sm space-y-2 select-text"
        style={{
          backgroundColor: theme.codeBg,
          color: theme.text
        }}
        onClick={() => inputRef.current?.focus()}
      >
        {/* Render lines */}
        {lines.map((line) => {
          if (line.type === 'input') {
            return (
              <div key={line.id} className="flex items-start gap-2">
                <span className="font-bold flex-shrink-0" style={{ color: theme.prompt }}>
                  u0_a248@localhost:~$
                </span>
                <span className="text-white font-medium break-all">{line.content}</span>
              </div>
            );
          }
          if (line.type === 'system') {
            return (
              <pre
                key={line.id}
                className="text-zinc-400 whitespace-pre-wrap leading-relaxed font-mono text-xs"
              >
                {line.content}
              </pre>
            );
          }
          if (line.type === 'error') {
            return (
              <div key={line.id} className="text-red-400 font-mono whitespace-pre-wrap">
                {line.content}
              </div>
            );
          }
          if (line.type === 'success') {
            return (
              <div key={line.id} className="text-emerald-400 font-mono whitespace-pre-wrap">
                {line.content}
              </div>
            );
          }
          return (
            <pre
              key={line.id}
              className="whitespace-pre-wrap break-all leading-relaxed font-mono text-xs"
              style={{ color: theme.text }}
            >
              {line.content}
            </pre>
          );
        })}

        {/* Live HTOP Widget if activated */}
        {isHtopActive && (
          <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-3 my-2 space-y-3 font-mono text-xs">
            <div className="flex justify-between items-center text-emerald-400 border-b border-zinc-800 pb-1">
              <span>HTOP v3.3.0 - Virtual Termux Process Monitor</span>
              <span className="text-zinc-500">Tasks: 18, 4 running</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-zinc-400">CPU [||||||||||||||||||</span>
                <span className="text-emerald-400 font-bold ml-1">
                  {processes.reduce((acc, p) => acc + p.cpu, 0).toFixed(1)}%
                </span>
                <span className="text-zinc-400">]</span>
              </div>
              <div>
                <span className="text-zinc-400">MEM [||||||||||</span>
                <span className="text-cyan-400 font-bold ml-1">1140M / 8192M</span>
                <span className="text-zinc-400">]</span>
              </div>
            </div>

            <div className="space-y-1 overflow-x-auto text-[11px]">
              <div className="grid grid-cols-12 text-zinc-500 font-bold border-b border-zinc-800 pb-1">
                <div className="col-span-2">PID</div>
                <div className="col-span-2">USER</div>
                <div className="col-span-2">CPU%</div>
                <div className="col-span-2">MEM%</div>
                <div className="col-span-4">COMMAND</div>
              </div>
              {processes.map((p) => (
                <div key={p.pid} className="grid grid-cols-12 text-zinc-300 hover:bg-zinc-900 py-0.5">
                  <div className="col-span-2 text-cyan-400">{p.pid}</div>
                  <div className="col-span-2 text-zinc-400">{p.user}</div>
                  <div className="col-span-2 text-emerald-400 font-semibold">{p.cpu}%</div>
                  <div className="col-span-2 text-yellow-400">{p.mem}%</div>
                  <div className="col-span-4 truncate text-zinc-200">{p.command}</div>
                </div>
              ))}
            </div>
            <div className="text-[10px] text-zinc-500">Нажмите 'q' или введите команду для выхода.</div>
          </div>
        )}

        {/* Active Command Input Line */}
        <div className="flex items-center gap-2 pt-1">
          <span className="font-bold flex-shrink-0" style={{ color: theme.prompt }}>
            u0_a248@localhost:~$
          </span>
          <div className="relative flex-1 flex items-center">
            <input
              ref={inputRef}
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
              className="w-full bg-transparent border-none outline-none font-mono text-xs sm:text-sm text-white focus:ring-0 p-0"
              spellCheck={false}
              autoComplete="off"
            />
            {/* Blinking block cursor */}
            <span
              className="inline-block w-2 h-4 cursor-blink ml-0.5"
              style={{ backgroundColor: theme.accent }}
            />
          </div>
        </div>

        <div ref={bottomRef} />
      </div>

      {/* Mobile Termux Shortcut Toolbar */}
      <div
        className="flex items-center gap-1.5 px-3 py-2 border-t overflow-x-auto select-none"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border
        }}
      >
        {['ESC', 'TAB', 'CTRL', 'ALT', '-', '/', '|', '~', '▲', '▼', 'CLR'].map((btn) => (
          <button
            key={btn}
            onClick={() => handleHelperButton(btn)}
            className="flex-shrink-0 min-w-[34px] px-2 py-1 text-xs font-mono font-bold rounded border transition-all active:scale-95"
            style={{
              backgroundColor: theme.codeBg,
              borderColor: theme.border,
              color: theme.accent
            }}
          >
            {btn}
          </button>
        ))}

        <div className="ml-auto flex items-center gap-1 pl-2">
          <button
            onClick={() => handleExecuteCommand(inputVal || 'help')}
            className="px-3 py-1 rounded text-xs font-mono font-bold flex items-center gap-1 text-zinc-950 transition-all active:scale-95"
            style={{ backgroundColor: theme.accent }}
          >
            <Play className="h-3 w-3 fill-current" />
            ENTER
          </button>
        </div>
      </div>
    </div>
  );
};
