# Termux V5 Cyber Studio

> Веб-студия «Кто сделает лучше?»: виртуальный Termux-терминал, арена дуэлей, инспектор архива `v5.b64` и сборщик проектов. Один HTML-файл, ноль внешних сетевых зависимостей.
>
> _Cyber Studio web app: virtual Termux terminal, algorithm duels, `v5.b64` payload inspector and project builder. Single-file HTML, fully offline._

## Возможности

- **Терминал Termux** — симуляция CLI (`cat`, `bzip2`, `neofetch`, `pkg`, `htop`, история, автодополнение, липкий модификатор `CTRL` с `^C`/`^L`, тач-панель клавиш). Команды `node -e` / `python -c` выполняются в **изолированной песочнице**: Web Worker без доступа к DOM + таймаут 3 с — зависший цикл не замораживает вкладку.
- **Арена «Кто Лучше?»** — гонка алгоритмов, демо-бенчмарк, терминальный спринт и викторина по Linux/Termux/bzip2.
- **Анализатор v5.b64** — разбор 50 чанков, hex-дамп, анатомия bzip2, анализ токенов; self-check целостности встроенного payload (CRC-32, константа зафиксирована в исходнике). Метки `~xxx` отображаются, но не верифицируются — алгоритм исходного формата не документирован (честно указано в UI).
- **Сборщик** — симуляция конвейера сборки с логом (лог можно скопировать) и тестовым запуском.
- **Live REPL** — выполнение JS-кода в той же песочнице (Worker + таймаут 5 с).
- **6 тем**, звуковые эффекты Web Audio API (синтез, без внешних файлов), выбор темы/вкладки/звука сохраняется в `localStorage`.

Все «метрики качества», баллы бенчмарка и статистика сборки — **демо-данные/симуляция**, что явно указано в интерфейсе.

## Быстрый старт

```sh
npm ci          # установка зависимостей
npm run dev     # дев-сервер (Vite)
npm run build   # production: dist/index.html — один самодостаточный файл
npm run preview # предпросмотр собранного файла
```

Шрифты (Inter, Fira Code, subsets latin+cyrillic) локальные — из `@fontsource-variable`, внешние CDN не используются.

## Проверки

```sh
npm run typecheck   # tsc --noEmit (strict)
npm run lint        # ESLint (typescript-eslint + react-hooks)
npm test            # Vitest: юниты payload/терминала/песочницы + RTL-смоуки
npm run build       # сборка single-file бандла
```

Всё это выполняется в CI (`.github/workflows/ci.yml`) на каждый push и pull request.

## Структура

```
src/
  App.tsx                 # оболочка: вкладки, темы, персистентность
  components/             # TerminalView, DuelArena, PayloadInspector, BuildHub, ...
  data/userPayload.ts     # встроенный payload v5.b64 + self-check CRC-32
  data/arenaContent.ts    # вопросы викторины и задачи спринта
  utils/terminalCommands.ts  # чистая диспетчеризация команд терминала
  utils/sandbox.ts        # изолированное выполнение кода (Web Worker + таймаут)
  utils/crc32.ts          # CRC-32 (IEEE) для целостности payload
  utils/clipboard.ts      # копирование с фолбэком и честным статусом
  utils/persistence.ts    # безопасный localStorage
```

## Карта веток

- **`main`** — это веб-приложение (данный репозиторий).
- **`cyber-studio-native`** — Android-Companion (`native/companion-app/`) поверх Termux.
  ⚠️ **Опубликованная версия ветки — устаревшая заглушка Stage 6/6.1**: `EmptyScenarioRegistry`, клиент всегда возвращает `NOT_IMPLEMENTED`, RUN_COMMAND/Apt/SAF в ней не реализованы. Актуальный исходник действующего Companion (typed-сценарии, подтверждения APT, SAF, история задач) по состоянию на этот коммит **в Git не опубликован** — см. handover-документ `FULL_COMPANION_HANDOVER_RU.md`. Не используйте README ветки как описание возможностей актуального Companion.

## Ограничения

- Терминал и все «системные» данные — **симуляция** в браузере, это не настоящий Termux и не эмулятор.
- Выполнение кода изолировано (Worker), но не является песочницей в смысле безопасности: у кода есть доступ к сети и API воркера. Не запускайте незнакомый код.
- Песочница использует `eval` намеренно (это её задача) и ограничена таймаутом.

## Лицензия

MIT — см. [LICENSE](LICENSE).
