import { RAW_PAYLOAD_STRING } from '../data/userPayload';
import type { AppTab, TerminalLine } from '../types';

/**
 * Чистая диспетчеризация команд виртуального терминала.
 * Не трогает DOM/state: возвращает строки, эффекты и запрос к песочнице —
 * компонент лишь применяет результат (см. TerminalView).
 */

export type TerminalSound = 'enter' | 'key' | 'success' | 'error';

export type TerminalEffect =
  | { type: 'sound'; name: TerminalSound }
  | { type: 'switchTab'; tab: AppTab }
  | { type: 'runCMatrix' }
  | { type: 'setHtop'; active: boolean }
  | { type: 'installPkg'; pkg: string };

export interface SandboxRequest {
  code: string;
  language: 'javascript';
}

export interface CommandContext {
  installedPkgs: string[];
  isHtopActive: boolean;
  makeId: () => string;
}

export interface CommandResult {
  lines: TerminalLine[];
  effects: TerminalEffect[];
  clearScreen: boolean;
  sandbox: SandboxRequest | null;
}

const EMPTY_RESULT: CommandResult = {
  lines: [],
  effects: [],
  clearScreen: false,
  sandbox: null,
};

const HELP_TEXT = `★ ДОСТУПНЫЕ КОМАНДЫ TERMUX:
--------------------------------------------------------------
• cat ~/v5.b64            - Показать переданные чанки архива v5
• bzip2 -dc ~/v5.b64      - Декодировать и проверить CRC потока v5.b64
• neofetch                - Системный отчет Termux & Android
• cmatrix                 - Запустить интерактивную анимацию Матрицы
• htop / top              - Монитор процессов и нагрузка памяти
• pkg install <pkg>       - Установить пакет (python, clang, rust, cmatrix)
• pkg list                - Список установленных пакетов
• node -e "<code>"        - Запуск JavaScript в изолированной песочнице (Worker, лимит 3 с)
• python -c "<code>"      - Выражения Python-режима (симуляция: общий JS-движок песочницы)
• arena                   - Перейти в арену дуэлей «Кто Лучше»
• build                   - Открыть сборщик проектов Termux
• inspect                 - Открыть бинарный инспектор чанков
• ls / pwd / uname / date - Стандартные утилиты POSIX
• clear                   - Очистить экран терминала
--------------------------------------------------------------`;

function outLine(ctx: CommandContext, type: TerminalLine['type'], content: string): TerminalLine {
  return { id: ctx.makeId(), type, content };
}

/** Убирает внешние кавычки аргумента: node -e "1 + 2" → 1 + 2 */
function stripOuterQuotes(value: string): string {
  return value.replace(/^["']|["']$/g, '');
}

export function executeCommand(rawCmd: string, ctx: CommandContext): CommandResult {
  const cmd = rawCmd.trim();
  if (!cmd) return EMPTY_RESULT;

  const args = cmd.split(' ');
  const root = args[0].toLowerCase();

  const lines: TerminalLine[] = [{ id: ctx.makeId(), type: 'input', content: cmd }];
  const effects: TerminalEffect[] = [{ type: 'sound', name: 'enter' }];
  let clearScreen = false;
  let sandbox: SandboxRequest | null = null;

  switch (root) {
    case 'clear':
    case 'cls':
      clearScreen = true;
      break;

    case 'help':
    case '?':
      lines.push(outLine(ctx, 'output', HELP_TEXT));
      break;

    case 'cat':
      if (args.includes('~/v5.b64') || args.includes('v5.b64')) {
        if (args.includes('head') || cmd.includes('head')) {
          const first10 = RAW_PAYLOAD_STRING.split('\n').slice(0, 10).join('\n');
          lines.push(
            outLine(
              ctx,
              'output',
              `${first10}\n... [еще 40 чанков, используйте 'inspect' для полного разбора]`
            )
          );
        } else {
          lines.push(outLine(ctx, 'output', RAW_PAYLOAD_STRING));
        }
      } else if (args[1]) {
        lines.push(outLine(ctx, 'output', `cat: ${args[1]}: No such file or directory`));
      } else {
        lines.push(outLine(ctx, 'output', 'cat: missing operand'));
      }
      break;

    case 'bzip2':
      lines.push(
        outLine(
          ctx,
          'success',
          `[+] Анализ потока bzip2 ~/v5.b64:
- Заголовок контейнера: BZh9 (900k блок) -> OK
- Блочная магия Пи: 0x314159265359 (1AY&SY) -> OK
- Контрольная сумма: 0xDBAE4183 -> OK
- Декодировано Хаффманом: 4156 символов (BWT 9240 байт)
- Статус: Обнаружен исходный код с UTF-8 кириллицей и C/JS синтаксисом.
- Замечание: Поток обрезан на 50 чанке (буфер Termux).
Готов к компиляции в модуле 'build'!`
        )
      );
      break;

    case 'neofetch':
      lines.push(
        outLine(
          ctx,
          'output',
          `       _             u0_a248@localhost
      | |            -----------------
  _  _| |_ _   _     OS: Termux / Android 14 (Linux 6.1 aarch64)
 / _(_   _) | | |    Host: Snapdragon 8 Gen 3 Mobile Virtualized
| (_) | |_| |_| |    Kernel: 6.1.43-termux-pro-v5
 \\___/ \\__)_____/    Uptime: 4 days, 18 hours, 32 mins
                     Packages: ${ctx.installedPkgs.length} (pkg/dpkg/npm)
                     Shell: bash 5.2.26
                     Terminal: termux-web-v5-pty
                     CPU: Cortex-X4 @ 3.30GHz (8 cores)
                     Memory: 1140MiB / 8192MiB
                     Project: v5.b64 Assembly Challenge`
        )
      );
      break;

    case 'cmatrix':
      effects.push({ type: 'runCMatrix' });
      lines.push(
        outLine(ctx, 'system', '[cmatrix запущен в фоновом режиме. Нажмите ESC для выхода]')
      );
      break;

    case 'htop':
    case 'top':
      effects.push({ type: 'setHtop', active: true });
      lines.push(
        outLine(ctx, 'system', '[HTOP активен. Введите "q" или нажмите кнопку CLR для выхода]')
      );
      break;

    case 'q':
      if (ctx.isHtopActive) {
        effects.push({ type: 'setHtop', active: false });
        lines.push(outLine(ctx, 'system', 'htop завершен.'));
      } else {
        lines.push(outLine(ctx, 'output', 'Нечего завершать.'));
      }
      break;

    case 'pkg':
      if (args[1] === 'install') {
        const pkgName = args[2] || 'app';
        effects.push({ type: 'installPkg', pkg: pkgName });
        effects.push({ type: 'sound', name: 'success' });
        lines.push(
          outLine(
            ctx,
            'success',
            `Updating database...
Fetching https://packages.termux.dev/apt/termux-main ...
Unpacking ${pkgName} (v2.1.4-arm64)...
Setting up ${pkgName}...
Success! Пакет '${pkgName}' готов к использованию.`
          )
        );
      } else if (args[1] === 'list') {
        lines.push(
          outLine(ctx, 'output', `Установленные пакеты: ${ctx.installedPkgs.join(', ')}`)
        );
      } else {
        lines.push(outLine(ctx, 'output', 'Использование: pkg install <name> | pkg list | pkg update'));
      }
      break;

    case 'node':
      if (args[1] === '-e' || args[1] === '-p') {
        sandbox = { code: stripOuterQuotes(args.slice(2).join(' ')), language: 'javascript' };
      } else {
        lines.push(
          outLine(
            ctx,
            'output',
            'Node.js v22.14.0 (Termux build). Используйте: node -e "Math.sqrt(256) * 10"'
          )
        );
      }
      break;

    case 'python':
    case 'python3':
      if (args[1] === '-c') {
        sandbox = { code: stripOuterQuotes(args.slice(2).join(' ')), language: 'javascript' };
      } else {
        lines.push(
          outLine(
            ctx,
            'output',
            'Python 3.12.3 (Termux aarch64). Используйте: python -c "print(42 ** 2)"'
          )
        );
      }
      break;

    case 'arena':
      effects.push({ type: 'switchTab', tab: 'arena' });
      lines.push(outLine(ctx, 'success', 'Переход в арену битв «Кто Лучше»...'));
      break;

    case 'build':
      effects.push({ type: 'switchTab', tab: 'build' });
      lines.push(outLine(ctx, 'success', 'Переход в Сборщик Проектов Termux...'));
      break;

    case 'inspect':
      effects.push({ type: 'switchTab', tab: 'inspect' });
      lines.push(outLine(ctx, 'success', 'Переход в Анализатор чанков v5.b64...'));
      break;

    case 'ls':
      lines.push(
        outLine(ctx, 'output', 'v5.b64  package.json  src/  dist/  Makefile  README.md  .bashrc')
      );
      break;

    case 'pwd':
      lines.push(outLine(ctx, 'output', '/data/data/com.termux/files/home'));
      break;

    case 'whoami':
      lines.push(outLine(ctx, 'output', 'u0_a248'));
      break;

    case 'uname':
      lines.push(
        outLine(ctx, 'output', 'Linux localhost 6.1.43-android14-arm64 #1 SMP PREEMPT aarch64 GNU/Linux')
      );
      break;

    case 'date':
      lines.push(outLine(ctx, 'output', new Date().toString()));
      break;

    case 'echo':
      lines.push(outLine(ctx, 'output', args.slice(1).join(' ')));
      break;

    default:
      effects.push({ type: 'sound', name: 'error' });
      lines.push(
        outLine(
          ctx,
          'error',
          `termux: command not found: ${root}. Введите 'help' для списка доступных команд.`
        )
      );
      break;
  }

  return { lines, effects, clearScreen, sandbox };
}

/** Оформление результата песочницы для вывода в терминал. */
export function formatSandboxOutput(result: {
  ok: boolean;
  value: string;
  logs: string[];
  error?: string;
}): string {
  if (!result.ok) return `SandboxError: ${result.error ?? 'неизвестная ошибка'}`;
  const parts = [...result.logs];
  if (result.value) parts.push(result.value);
  return parts.length > 0 ? parts.join('\n') : '(выполнено, вывода нет)';
}
