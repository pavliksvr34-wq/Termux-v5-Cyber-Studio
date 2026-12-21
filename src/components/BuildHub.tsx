import React, { useState, useEffect } from 'react';
import { sounds } from '../utils/audio';
import { useCopy } from '../utils/clipboard';
import confetti from 'canvas-confetti';
import {
  Hammer,
  Play,
  CheckCircle2,
  Terminal,
  Copy,
  Check,
  RefreshCw
} from 'lucide-react';

interface BuildTemplate {
  id: string;
  title: string;
  desc: string;
  tech: string[];
  stages: string[];
  demoType: 'game' | 'tool' | 'diag';
}

const TEMPLATES: BuildTemplate[] = [
  {
    id: 'cyber_v5',
    title: 'Cyber-Arena v5 (Сборка Термукс)',
    desc: 'Интерактивная киберпанк-игра с рендером матрицы на канвасе и звуковым синтезом.',
    tech: ['React 19', 'Vite 7', 'Tailwind CSS', 'Web Audio API', 'SingleFile'],
    stages: [
      'Проверка ARM64 toolchain (clang, node v22, npm)',
      'Чтение и декомпрессия заголовков ~/v5.b64',
      'Оптимизация дерева Хаффмана и BWT-матрицы',
      'Компиляция TypeScript и бандлинг ассетов',
      'Финальная генерация dist/index.html (Single-File)'
    ],
    demoType: 'game'
  },
  {
    id: 'b64_engine',
    title: 'Ultra-Bzip2 & Base64 Streamer',
    desc: 'Высокоскоростная утилита для передачи бинарных архивов через мобильный терминал.',
    tech: ['C++20', 'libbz2', 'ARM NEON SIMD', 'Coreutils'],
    stages: [
      'Инициализация gcc-aarch64-linux-android',
      'Сборка SIMD-ускоренного модуля Base64',
      'Проверка CRC-32 полинома 0xEDB88320',
      'Генерация статического исполняемого файла v5.elf'
    ],
    demoType: 'tool'
  },
  {
    id: 'sys_probe',
    title: 'Android Hardware & Battery Diagnostics',
    desc: 'Диагностика чипсета Snapdragon, троттлинга процессора и сенсоров устройства.',
    tech: ['Termux:API', 'Linux Sysfs', 'Bash Shell', 'Python 3'],
    stages: [
      'Подключение к сокету termux-api daemon',
      'Чтение температурных зон /sys/class/thermal',
      'Калибровка счетчиков батареи и ядер CPU',
      'Форматирование отчета в ANSI-палитре'
    ],
    demoType: 'diag'
  }
];

export const BuildHub: React.FC = () => {
  const [selectedTemplate, setSelectedTemplate] = useState<BuildTemplate>(TEMPLATES[0]);
  const [isBuilding, setIsBuilding] = useState<boolean>(false);
  const [buildLogs, setBuildLogs] = useState<string[]>([]);
  const [buildProgress, setBuildProgress] = useState<number>(0);
  const [buildSuccess, setBuildSuccess] = useState<boolean>(false);
  const [demoOutput, setDemoOutput] = useState<string | null>(null);
  const { status: copyStatus, copy } = useCopy();

  const startBuild = () => {
    sounds.playCommandEnter();
    setBuildLogs([]);
    setBuildProgress(0);
    setBuildSuccess(false);
    setDemoOutput(null);
    setIsBuilding(true);
  };

  // Симуляция конвейера живёт в useEffect: интервал очищается при
  // размонтировании — звуки шагов больше не доигрывают после ухода со вкладки.
  useEffect(() => {
    if (!isBuilding) return;
    const stages = selectedTemplate.stages;
    let currentStage = 0;

    const interval = window.setInterval(() => {
      if (currentStage < stages.length) {
        const stageName = stages[currentStage];
        sounds.playKeyClick();
        setBuildLogs((prev) => [
          ...prev,
          `[STEP ${currentStage + 1}/${stages.length}] ${stageName} ... OK`
        ]);
        currentStage++;
        setBuildProgress(Math.round((currentStage / stages.length) * 100));
      } else {
        window.clearInterval(interval);
        setIsBuilding(false);
        setBuildSuccess(true);
        sounds.playSuccess();
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
        setBuildLogs((prev) => [
          ...prev,
          '',
          '✓ СБОРКА УСПЕШНО ЗАВЕРШЕНА: 0 ошибок, 0 предупреждений',
          '✓ Размер артефакта: 204.69 kB (SingleFile bundle)',
          '✓ Проект собран через нативный Termux toolchain!'
        ]);
      }
    }, 600);
    return () => window.clearInterval(interval);
  }, [isBuilding, selectedTemplate]);

  const handleRunDemo = () => {
    sounds.playMatrixBeep();
    if (selectedTemplate.demoType === 'game') {
      setDemoOutput('CYBER-ARENA v5 RUNNING:\nFPS: 60 | Entities: 256 | Canvas: Ready\nИспользуйте Арену для сражений!');
    } else if (selectedTemplate.demoType === 'tool') {
      setDemoOutput('BZIP2 STREAMER v5:\nTesting stream ~/v5.b64 ... 2692 bytes processed in 1.4ms (1.92 MB/s)\nCRC: 0xDBAE4183 (MATCH)');
    } else {
      setDemoOutput('DEVICE DIAGNOSTIC REPORT:\nDevice: ARM64 Android 14\nBattery: 84% (Good, 29.8°C)\nActive Cores: 8/8 @ 3.3GHz\nGovernor: schedutil');
    }
  };

  const handleCopyLog = () => {
    sounds.playKeyClick();
    // Копируется реально собранный лог конвейера (не заглушка «кода артефакта»)
    void copy(buildLogs.join('\n') || '(лог пуст — запустите сборку)');
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-cyan-500/30 bg-gradient-to-r from-cyan-950/40 via-zinc-900 to-emerald-950/30 p-6 shadow-xl backdrop-blur">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-3 py-1 text-xs font-mono text-cyan-300">
              <Hammer className="h-3.5 w-3.5" />
              <span>«Собиралось через термукс» — Нативный Сборщик</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              Конвейер Сборки & Компилятор Проектов
            </h2>
            <p className="text-sm text-zinc-300 max-w-2xl">
              Сборка легковесных одностраничных бандлов, C++ утилит и мобильных скриптов прямо в виртуализированной среде Termux.
            </p>
          </div>

          <button
            onClick={startBuild}
            disabled={isBuilding}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 px-5 py-3 text-xs font-bold font-mono text-zinc-950 transition-all shadow-lg shadow-cyan-500/20 active:scale-95 self-start md:self-auto"
          >
            {isBuilding ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Идет сборка ({buildProgress}%)...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                Запустить Сборку
              </>
            )}
          </button>
        </div>
      </div>

      {/* Templates Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {TEMPLATES.map((tmpl) => {
          const isSelected = selectedTemplate.id === tmpl.id;
          return (
            <div
              key={tmpl.id}
              onClick={() => {
                if (!isBuilding) {
                  sounds.playKeyClick();
                  setSelectedTemplate(tmpl);
                  setBuildLogs([]);
                  setBuildProgress(0);
                  setBuildSuccess(false);
                  setDemoOutput(null);
                }
              }}
              className={`rounded-2xl border p-5 cursor-pointer transition-all ${
                isSelected
                  ? 'border-cyan-500/80 bg-cyan-950/30 shadow-lg shadow-cyan-950/50'
                  : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700 hover:bg-zinc-800/40'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="rounded-lg bg-zinc-800 px-2 py-0.5 text-[11px] font-mono text-cyan-400 font-bold">
                  {tmpl.id}
                </span>
                {isSelected && <CheckCircle2 className="h-4 w-4 text-cyan-400" />}
              </div>

              <h3 className="text-base font-bold text-white mb-1">{tmpl.title}</h3>
              <p className="text-xs text-zinc-400 leading-relaxed mb-4">{tmpl.desc}</p>

              <div className="flex flex-wrap gap-1.5">
                {tmpl.tech.map((t, idx) => (
                  <span
                    key={idx}
                    className="rounded bg-zinc-800/80 px-2 py-0.5 text-[10px] font-mono text-zinc-300"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Build Terminal & Live Progress */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-4 font-mono text-xs shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-cyan-400" />
            <span className="font-bold text-white">Вывод конвейера: {selectedTemplate.title}</span>
          </div>

          <div className="flex items-center gap-2 text-zinc-400">
            <span>Прогресс: {buildProgress}%</span>
            <div className="w-24 bg-zinc-800 h-2 rounded-full overflow-hidden">
              <div
                className="bg-cyan-400 h-full rounded-full transition-all duration-300"
                style={{ width: `${buildProgress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Console Log Area */}
        <div className="min-h-[160px] max-h-[300px] overflow-y-auto space-y-1 text-zinc-300 p-2">
          {buildLogs.length === 0 ? (
            <div className="text-zinc-600 italic py-6 text-center">
              Нажмите «Запустить Сборку» для запуска конвейера Termux...
            </div>
          ) : (
            buildLogs.map((log, idx) => (
              <div
                key={idx}
                className={
                  log.includes('УСПЕШНО')
                    ? 'text-emerald-400 font-bold'
                    : log.includes('STEP')
                    ? 'text-cyan-300'
                    : 'text-zinc-300'
                }
              >
                {log}
              </div>
            ))
          )}
        </div>

        {/* Post-build Actions */}
        {buildSuccess && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-4">
            <div className="flex items-center gap-2 text-emerald-400 font-bold">
              <CheckCircle2 className="h-4 w-4" />
              <span>Артефакт готов к запуску и экспорту</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleRunDemo}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3.5 py-2 text-xs font-bold text-zinc-950 transition-all active:scale-95"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Тестовый запуск
              </button>

              <button
                onClick={handleCopyLog}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 px-3.5 py-2 text-xs text-zinc-200 transition-all"
              >
                {copyStatus === 'ok' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copyStatus === 'ok'
                  ? 'Скопировано'
                  : copyStatus === 'fail'
                    ? 'Не удалось скопировать'
                    : 'Скопировать лог'}
              </button>
            </div>
          </div>
        )}

        {/* Live Demo Output Box */}
        {demoOutput && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-2 mt-3">
            <div className="text-[11px] font-bold text-emerald-400 flex items-center gap-1.5">
              <Terminal className="h-3.5 w-3.5" />
              РЕЗУЛЬТАТ ТЕСТОВОГО ЗАПУСКА АРТЕФАКТА:
            </div>
            <pre className="text-xs text-zinc-200 whitespace-pre-wrap">{demoOutput}</pre>
          </div>
        )}
      </div>
    </div>
  );
};
