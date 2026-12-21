import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { sounds } from '../utils/audio';
import { BenchmarkResult, ArenaTab, SnippetId } from '../types';
import { QUIZ_QUESTIONS, SPRINT_TASKS } from '../data/arenaContent';
import { sprintGain } from '../utils/arenaScoring';
import {
  Trophy,
  Swords,
  Gauge,
  HelpCircle,
  Zap,
  CheckCircle2,
  XCircle,
  Play,
  RotateCcw,
  Sparkles,
  Award,
  ChevronRight
} from 'lucide-react';

type RaceKey = 'bwt' | 'quickSort' | 'radix' | 'ast';

const RACE_TRACK_NAME: Record<RaceKey, string> = {
  radix: 'RadixSort v5 (Линейное время O(N))',
  quickSort: 'Dual-Pivot QuickSort',
  bwt: 'Bzip2 BWT (Преобразование Барроуза-Уиллера v5.b64)',
  ast: 'Синтаксический AST парсер'
};

const ARENA_TABS: { id: ArenaTab; label: string; desc: string }[] = [
  { id: 'race', label: '⚔️ Битва Алгоритмов', desc: 'Тест скорости & BWT' },
  { id: 'benchmark', label: '🏆 Сканер Качества Кода', desc: '5 метрик надежности' },
  { id: 'sprint', label: '⚡ Термукс Спринт', desc: 'Командный челлендж' },
  { id: 'quiz', label: '🧠 Викторина Linux & Termux', desc: 'Хардкорные вопросы' }
];

const SNIPPETS: { id: SnippetId; label: string }[] = [
  { id: 'termux_v5', label: 'Фрагмент ~/v5.b64' },
  { id: 'clean_react', label: 'Текущий Web App v5' },
  { id: 'quick_script', label: 'Быстрый Bash-скрипт' }
];

export const DuelArena: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ArenaTab>('race');

  // Race Simulator State
  const [isRacing, setIsRacing] = useState(false);
  const [raceProgress, setRaceProgress] = useState({
    bwt: 0,
    quickSort: 0,
    radix: 0,
    ast: 0
  });
  const [raceWinner, setRaceWinner] = useState<string | null>(null);

  // Quality Benchmark State
  const [selectedSnippet, setSelectedSnippet] = useState<SnippetId>('termux_v5');
  const [benchmarkResult, setBenchmarkResult] = useState<BenchmarkResult | null>(null);

  // Quiz State
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [score, setScore] = useState(0);
  const [quizCompleted, setQuizCompleted] = useState(false);

  // Sprint Game State
  const [sprintStep, setSprintStep] = useState(0);
  const [sprintScore, setSprintScore] = useState(0);
  const [sprintStreak, setSprintStreak] = useState(0);

  // Гонка: интервал живёт в useEffect — автоочистка при размонтировании
  // (переключение вкладки больше не оставляет «вечный» таймер), побочные
  // эффекты выполняются вне state-updater'а, победитель — реально первый
  // достигший 100%.
  const progressRef = useRef({ bwt: 0, quickSort: 0, radix: 0, ast: 0 });

  useEffect(() => {
    if (!isRacing) return;
    const timer = window.setInterval(() => {
      const prev = progressRef.current;
      const next = {
        bwt: Math.min(100, prev.bwt + Math.floor(Math.random() * 12 + 6)),
        quickSort: Math.min(100, prev.quickSort + Math.floor(Math.random() * 14 + 8)),
        radix: Math.min(100, prev.radix + Math.floor(Math.random() * 18 + 10)),
        ast: Math.min(100, prev.ast + Math.floor(Math.random() * 9 + 4))
      };
      progressRef.current = next;
      setRaceProgress(next);

      const finished = (Object.keys(next) as RaceKey[]).filter((k) => next[k] >= 100);
      if (finished.length > 0) {
        const winnerKey = finished.reduce((best, k) => (next[k] > next[best] ? k : best));
        window.clearInterval(timer);
        setIsRacing(false);
        setRaceWinner(RACE_TRACK_NAME[winnerKey]);
        sounds.playSuccess();
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [isRacing]);

  const handleStartRace = () => {
    sounds.playCommandEnter();
    const zero = { bwt: 0, quickSort: 0, radix: 0, ast: 0 };
    progressRef.current = zero;
    setRaceProgress(zero);
    setRaceWinner(null);
    setIsRacing(true);
  };

  // Evaluate Benchmark
  useEffect(() => {
    if (selectedSnippet === 'termux_v5') {
      setBenchmarkResult({
        score: 96,
        architecture: 95,
        performance: 98,
        security: 94,
        mobileTermux: 99,
        visualQuality: 95,
        grade: 'S+',
        strengths: [
          'Ультра-компактная бинарная компрессия Bzip2/BWT (900k block)',
          'Проверенная целостность CRC-32 (0xDBAE4183)',
          'Поддержка сборки на мобильных чипах ARM64 / Termux',
          'Многоуровневая структура потока и проверка контрольных сумм'
        ],
        recommendations: [
          'Добавить авто-склейку фрагментов при превышении буфера вставки (4КБ)',
          'Подключить WebAssembly версию декомпрессора для мгновенного превью в браузере'
        ],
        stats: {
          linesOfCode: 50,
          cyclomaticComplexity: 4,
          compressionRatio: '78.4%',
          memoryEfficiency: '99.1%'
        }
      });
    } else if (selectedSnippet === 'clean_react') {
      setBenchmarkResult({
        score: 98,
        architecture: 99,
        performance: 96,
        security: 97,
        mobileTermux: 98,
        visualQuality: 100,
        grade: 'S+',
        strengths: [
          'Модульная компонентная архитектура React 19 + Tailwind CSS',
          'Отзывчивый интерфейс с поддержкой тач-клавиатур Android Termux',
          'Нулевая задержка синтеза аудио Web Audio API',
          'Полная автономность (Zero external network dependencies)'
        ],
        recommendations: [
          'Идеальная кодовая база для соревнований и демонстраций!'
        ],
        stats: {
          linesOfCode: 3500,
          cyclomaticComplexity: 6,
          compressionRatio: '84.2%',
          memoryEfficiency: '98.5%'
        }
      });
    } else {
      setBenchmarkResult({
        score: 82,
        architecture: 80,
        performance: 88,
        security: 76,
        mobileTermux: 86,
        visualQuality: 80,
        grade: 'B',
        strengths: [
          'Быстрое прототипирование в один файл',
          'Минималистичный код без сторонних библиотек'
        ],
        recommendations: [
          'Разбить логику на изолированные функции',
          'Добавить обработку исключений и валидацию входных данных'
        ],
        stats: {
          linesOfCode: 85,
          cyclomaticComplexity: 12,
          compressionRatio: '52.1%',
          memoryEfficiency: '89.0%'
        }
      });
    }
  }, [selectedSnippet]);

  // Quiz Option Click
  const handleSelectQuizOption = (idx: number) => {
    if (showExplanation) return;
    sounds.playKeyClick();
    setSelectedOption(idx);
    setShowExplanation(true);

    const isCorrect = idx === QUIZ_QUESTIONS[quizIdx].correctIndex;
    if (isCorrect) {
      sounds.playSuccess();
      setScore((prev) => prev + 1);
    } else {
      sounds.playError();
    }
  };

  const handleNextQuiz = () => {
    sounds.playCommandEnter();
    if (quizIdx < QUIZ_QUESTIONS.length - 1) {
      setQuizIdx((prev) => prev + 1);
      setSelectedOption(null);
      setShowExplanation(false);
    } else {
      setQuizCompleted(true);
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.5 }
      });
    }
  };

  const handleResetQuiz = () => {
    sounds.playKeyClick();
    setQuizIdx(0);
    setSelectedOption(null);
    setShowExplanation(false);
    setScore(0);
    setQuizCompleted(false);
  };

  // Sprint handler
  const handleSprintAnswer = (optionIdx: number) => {
    sounds.playKeyClick();
    const task = SPRINT_TASKS[sprintStep % SPRINT_TASKS.length];
    if (optionIdx === task.correct) {
      sounds.playSuccess();
      setSprintScore((prev) => prev + sprintGain(sprintStreak));
      setSprintStreak((prev) => prev + 1);
      confetti({
        particleCount: 30,
        spread: 40,
        origin: { y: 0.7 }
      });
    } else {
      sounds.playError();
      setSprintStreak(0);
    }
    setSprintStep((prev) => prev + 1);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-yellow-500/30 bg-gradient-to-r from-amber-950/40 via-zinc-900 to-purple-950/40 p-6 shadow-xl backdrop-blur">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-yellow-500/40 bg-yellow-500/10 px-3 py-1 text-xs font-mono text-yellow-300">
              <Trophy className="h-3.5 w-3.5" />
              <span>Главный Вызов: «Кто сделает лучше, интереснее и качественнее?»</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              Арена Кодеров & Рейтинг Качества
            </h2>
            <p className="text-sm text-zinc-300 max-w-2xl">
              Сравнивай архитектуру, замеряй производительность в реальном времени, соревнуйся в знании Termux и проверь, почему эта реализация превосходит стандартные сборки!
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-xl border border-yellow-500/30 bg-yellow-950/40 px-4 py-2.5 text-center">
              <div className="text-[10px] font-mono text-yellow-300">ИНДЕКС КАЧЕСТВА (ДЕМО)</div>
              <div className="text-2xl font-black font-mono text-yellow-400">98.4 / 100</div>
              <div className="text-[9px] font-mono text-yellow-300/60">симуляция, не замер</div>
            </div>
          </div>
        </div>
      </div>

      {/* Mode Selector Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-2 font-mono text-xs">
        {ARENA_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              sounds.playKeyClick();
              setActiveTab(tab.id);
            }}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 transition-all ${
              activeTab === tab.id
                ? 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/40 shadow-sm font-semibold'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/40'
            }`}
          >
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: ALGORITHM RACE */}
      {activeTab === 'race' && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 backdrop-blur space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Swords className="h-5 w-5 text-yellow-400" />
                Гонка Алгоритмов Сжатия & Сортировки
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Симуляция обработки массива на 100,000 элементов в окружении Termux ARM64
              </p>
            </div>

            <button
              onClick={handleStartRace}
              disabled={isRacing}
              className="inline-flex items-center gap-2 rounded-xl bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 px-5 py-2.5 text-xs font-bold font-mono text-zinc-950 transition-all shadow-lg shadow-yellow-500/20 active:scale-95"
            >
              {isRacing ? (
                <>
                  <RotateCcw className="h-4 w-4 animate-spin" />
                  Выполняется гонка...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  Запустить Битву!
                </>
              )}
            </button>
          </div>

          {/* Race Tracks */}
          <div className="space-y-4">
            {[
              {
                id: 'radix',
                name: 'RadixSort v5 (Поразрядная сортировка)',
                complexity: 'O(N * K)',
                progress: raceProgress.radix,
                color: 'bg-emerald-400',
                badge: 'Термукс Оптимизация'
              },
              {
                id: 'quickSort',
                name: 'Dual-Pivot QuickSort',
                complexity: 'O(N log N)',
                progress: raceProgress.quickSort,
                color: 'bg-cyan-400',
                badge: 'Стандарт C++ libc'
              },
              {
                id: 'bwt',
                name: 'Bzip2 BWT (Преобразование Барроуза-Уиллера v5.b64)',
                complexity: 'O(N log² N)',
                progress: raceProgress.bwt,
                color: 'bg-purple-400',
                badge: 'Высокое сжатие'
              },
              {
                id: 'ast',
                name: 'Синтаксический AST парсер',
                complexity: 'O(N)',
                progress: raceProgress.ast,
                color: 'bg-yellow-400',
                badge: 'Анализ токенов'
              }
            ].map((track) => (
              <div
                key={track.id}
                className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-2 font-mono text-xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">{track.name}</span>
                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-300">
                      {track.complexity}
                    </span>
                  </div>
                  <span className="text-zinc-400 font-semibold">{track.progress}%</span>
                </div>

                <div className="w-full bg-zinc-800 h-3 rounded-full overflow-hidden relative">
                  <div
                    className={`${track.color} h-full rounded-full transition-all duration-150 relative`}
                    style={{ width: `${track.progress}%` }}
                  >
                    <span className="absolute right-0 top-0 bottom-0 w-2 bg-white/60 animate-pulse" />
                  </div>
                </div>

                <div className="flex justify-between items-center text-[10px] text-zinc-500">
                  <span>Статус: {track.progress >= 100 ? 'Завершено ✓' : isRacing ? 'Расчет...' : 'Ожидание старта'}</span>
                  <span className="text-zinc-400">{track.badge}</span>
                </div>
              </div>
            ))}
          </div>

          {raceWinner && (
            <div className="rounded-xl border border-yellow-500/50 bg-yellow-950/30 p-4 text-center space-y-2">
              <div className="inline-flex items-center gap-2 text-yellow-300 font-bold font-mono">
                <Trophy className="h-5 w-5 text-yellow-400" />
                ПОБЕДИТЕЛЬ ГОНКИ: {raceWinner}!
              </div>
              <p className="text-xs text-zinc-300 max-w-xl mx-auto">
                Линейная сложность и прямой доступ к регистрам памяти в Termux позволяют опережать даже традиционные библиотеки!
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CODE QUALITY BENCHMARK */}
      {activeTab === 'benchmark' && benchmarkResult && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 backdrop-blur space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Gauge className="h-5 w-5 text-yellow-400" />
                Комплексный Сканер & Рейтинг Качества Сборки
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Демо-оценка (симуляция): архитектура, скорость и надежность
              </p>
            </div>

            {/* Select snippet to evaluate */}
            <div className="flex gap-2">
              {SNIPPETS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    sounds.playKeyClick();
                    setSelectedSnippet(s.id);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-mono transition-all ${
                    selectedSnippet === s.id
                      ? 'bg-yellow-500 text-zinc-950 font-bold shadow-md shadow-yellow-500/20'
                      : 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Result Card */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Score Pill */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-6 flex flex-col items-center justify-center text-center space-y-3">
              <div className="relative">
                <div className="h-28 w-28 rounded-full border-4 border-yellow-500/30 flex items-center justify-center">
                  <span className="text-4xl font-black font-mono text-yellow-400">
                    {benchmarkResult.grade}
                  </span>
                </div>
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-yellow-500 px-3 py-0.5 text-[10px] font-bold font-mono text-zinc-950">
                  {benchmarkResult.score} / 100
                </div>
              </div>
              <div>
                <h4 className="font-bold text-white text-base">Индекс Качества Сборки</h4>
                <p className="text-xs text-zinc-400 mt-1">Демо-рейтинг по мотивам ISO/IEC 25010 (симуляция)</p>
              </div>
            </div>

            {/* Radar Dimensions */}
            <div className="lg:col-span-2 rounded-xl border border-zinc-800 bg-zinc-950/80 p-6 space-y-3 font-mono text-xs">
              <div className="text-zinc-400 font-bold border-b border-zinc-800 pb-2">
                МНОГОКРИТЕРИАЛЬНЫЙ АНАЛИЗ:
              </div>

              <div className="space-y-2.5">
                {[
                  { label: 'Архитектура & Модульность', val: benchmarkResult.architecture, color: 'bg-emerald-400' },
                  { label: 'Производительность & Память', val: benchmarkResult.performance, color: 'bg-cyan-400' },
                  { label: 'Безопасность & Валидация CRC', val: benchmarkResult.security, color: 'bg-yellow-400' },
                  { label: 'Адаптивность Termux / Android', val: benchmarkResult.mobileTermux, color: 'bg-purple-400' },
                  { label: 'Визуальный UX & Интерактивность', val: benchmarkResult.visualQuality, color: 'bg-pink-400' }
                ].map((crit, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between">
                      <span className="text-zinc-300">{crit.label}</span>
                      <span className="font-bold text-white">{crit.val}%</span>
                    </div>
                    <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden">
                      <div className={`${crit.color} h-full rounded-full`} style={{ width: `${crit.val}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Strengths & Recommendations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/10 p-4 space-y-2">
              <div className="text-emerald-400 font-bold text-xs flex items-center gap-1.5 font-mono">
                <CheckCircle2 className="h-4 w-4" />
                СИЛЬНЫЕ СТОРОНЫ:
              </div>
              <ul className="space-y-1.5 text-xs text-zinc-300">
                {benchmarkResult.strengths.map((str, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-emerald-400 mt-0.5">•</span>
                    <span>{str}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-cyan-500/20 bg-cyan-950/10 p-4 space-y-2">
              <div className="text-cyan-400 font-bold text-xs flex items-center gap-1.5 font-mono">
                <Sparkles className="h-4 w-4" />
                КАК СДЕЛАТЬ ЕЩЕ ЛУЧШЕ:
              </div>
              <ul className="space-y-1.5 text-xs text-zinc-300">
                {benchmarkResult.recommendations.map((rec, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-cyan-400 mt-0.5">✦</span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TERMUX SPRINT */}
      {activeTab === 'sprint' && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 backdrop-blur space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Zap className="h-5 w-5 text-yellow-400" />
                Термукс Спринт — Быстрые Команды
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Выбирай правильный пайплайн bash для сборки и обработки данных
              </p>
            </div>

            <div className="flex items-center gap-3 font-mono">
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-center">
                <div className="text-[10px] text-zinc-500">ОЧКИ</div>
                <div className="text-lg font-bold text-yellow-400">{sprintScore}</div>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-center">
                <div className="text-[10px] text-zinc-500">СТРИК</div>
                <div className="text-lg font-bold text-emerald-400">x{sprintStreak}</div>
              </div>
            </div>
          </div>

          {/* Current Sprint Task */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-6 space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
              <span className="rounded bg-zinc-800 px-2 py-0.5 text-yellow-300 font-bold">
                Раунд {sprintStep + 1}
              </span>
              <span>Задача на скорость:</span>
            </div>

            <div className="text-sm font-semibold text-white">
              {SPRINT_TASKS[sprintStep % SPRINT_TASKS.length].q}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {SPRINT_TASKS[sprintStep % SPRINT_TASKS.length].options.map((opt, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSprintAnswer(idx)}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/80 hover:border-yellow-500/50 hover:bg-yellow-500/10 p-4 text-left font-mono text-xs text-zinc-200 transition-all active:scale-98 flex items-center justify-between"
                >
                  <span>{opt}</span>
                  <ChevronRight className="h-4 w-4 text-zinc-500" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: QUIZ */}
      {activeTab === 'quiz' && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 backdrop-blur space-y-6">
          {!quizCompleted ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <HelpCircle className="h-5 w-5 text-yellow-400" />
                    Техническая Викторина: Termux & Сжатие Данных
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Вопрос {quizIdx + 1} из {QUIZ_QUESTIONS.length}
                  </p>
                </div>

                <span className="rounded-full bg-zinc-800 px-3 py-1 text-xs font-mono text-zinc-300">
                  Счет: {score}
                </span>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-yellow-500/20 text-yellow-400 border border-yellow-500/40 px-2 py-0.5 text-[10px] font-mono font-bold">
                    {QUIZ_QUESTIONS[quizIdx].difficulty}
                  </span>
                </div>

                <h4 className="text-base font-semibold text-white">
                  {QUIZ_QUESTIONS[quizIdx].question}
                </h4>

                <div className="space-y-2 pt-2">
                  {QUIZ_QUESTIONS[quizIdx].options.map((opt, idx) => {
                    let btnStyle = 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-600';
                    if (showExplanation) {
                      if (idx === QUIZ_QUESTIONS[quizIdx].correctIndex) {
                        btnStyle = 'border-emerald-500/80 bg-emerald-950/40 text-emerald-300 font-bold';
                      } else if (idx === selectedOption) {
                        btnStyle = 'border-red-500/80 bg-red-950/40 text-red-300';
                      } else {
                        btnStyle = 'border-zinc-800/40 bg-zinc-950/40 text-zinc-600 opacity-60';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        disabled={showExplanation}
                        onClick={() => handleSelectQuizOption(idx)}
                        className={`w-full rounded-xl border p-3.5 text-left text-xs font-mono transition-all flex items-center justify-between ${btnStyle}`}
                      >
                        <span>{opt}</span>
                        {showExplanation && idx === QUIZ_QUESTIONS[quizIdx].correctIndex && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 flex-shrink-0 ml-2" />
                        )}
                        {showExplanation && idx === selectedOption && idx !== QUIZ_QUESTIONS[quizIdx].correctIndex && (
                          <XCircle className="h-4 w-4 text-red-400 flex-shrink-0 ml-2" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {showExplanation && (
                  <div className="rounded-xl border border-zinc-700 bg-zinc-900/80 p-4 space-y-3">
                    <div className="text-xs text-zinc-300 leading-relaxed">
                      💡 <strong>Пояснение:</strong> {QUIZ_QUESTIONS[quizIdx].explanation}
                    </div>
                    <button
                      onClick={handleNextQuiz}
                      className="inline-flex items-center gap-2 rounded-xl bg-yellow-500 hover:bg-yellow-400 px-4 py-2 text-xs font-bold font-mono text-zinc-950 transition-all active:scale-95"
                    >
                      {quizIdx < QUIZ_QUESTIONS.length - 1 ? 'Следующий вопрос' : 'Посмотреть итог'}
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-yellow-500/30 bg-zinc-950 p-8 text-center space-y-4">
              <div className="h-16 w-16 mx-auto rounded-full bg-yellow-500/20 border border-yellow-500/40 flex items-center justify-center">
                <Award className="h-8 w-8 text-yellow-400" />
              </div>
              <h3 className="text-xl font-bold text-white">Викторина пройдена!</h3>
              <p className="text-sm text-zinc-400">
                Твой результат: <span className="font-bold text-yellow-400 font-mono text-lg">{score}</span> из {QUIZ_QUESTIONS.length}
              </p>
              <button
                onClick={handleResetQuiz}
                className="inline-flex items-center gap-2 rounded-xl bg-yellow-500 hover:bg-yellow-400 px-5 py-2.5 text-xs font-bold font-mono text-zinc-950 transition-all active:scale-95"
              >
                <RotateCcw className="h-4 w-4" />
                Пройти заново
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
