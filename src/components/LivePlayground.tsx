import React, { useState } from 'react';
import { sounds } from '../utils/audio';
import { runIsolated } from '../utils/sandbox';
import { useCopy } from '../utils/clipboard';
import { Play, RotateCcw, Copy, Check, Code2 } from 'lucide-react';

const PRESETS = [
  {
    id: 'bzip2_check',
    name: 'Bzip2 CRC-32 & Magic Verification',
    code: `// Проверка заголовков ~/v5.b64
function checkBzip2Header() {
  const magic = "BZh9";
  const piBlockMagic = "0x314159265359";
  const crc = 0xDBAE4183;
  const origPtr = 27475;
  
  return {
    status: "VALID_HEADER",
    magic,
    blockSize: "900,000 bytes (Block 9)",
    crcHex: "0x" + crc.toString(16).toUpperCase(),
    bwtPointer: origPtr,
    isPiConstant: piBlockMagic === "0x314159265359"
  };
}

checkBzip2Header();`
  },
  {
    id: 'termux_matrix',
    name: 'Termux Fast Token Scanner',
    code: `// Анализ токенов кода и кириллицы
const sampleTokens = ["function", "const", "return", "термукс", "сборка", "качество"];
const results = sampleTokens.map(word => ({
  word,
  length: word.length,
  isCyrillic: /[а-яё]/i.test(word),
  asciiSafe: !/[а-яё]/i.test(word)
}));

results;`
  },
  {
    id: 'perf_calc',
    name: 'Benchmark: Operations Per Millisecond',
    code: `// Замер скорости выполнения в цикле
const start = performance.now();
let acc = 0;
for (let i = 0; i < 500000; i++) {
  acc += (i * 3) ^ 5;
}
const elapsed = performance.now() - start;

({
  iterations: 500000,
  elapsedMs: elapsed.toFixed(3),
  opsPerMs: Math.round(500000 / Math.max(elapsed, 0.001)),
  status: "Optimal Performance"
});`
  }
];

export const LivePlayground: React.FC = () => {
  const [code, setCode] = useState<string>(PRESETS[0].code);
  const [output, setOutput] = useState<string>('');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [executionTime, setExecutionTime] = useState<number | null>(null);
  const { status: copyStatus, copy } = useCopy();

  // Код исполняется в изолированном Web Worker с таймаутом: зависший цикл
  // не замораживает вкладку, доступа к DOM страницы у кода нет.
  const runCode = async () => {
    if (isRunning) return;
    sounds.playCommandEnter();
    setIsRunning(true);
    const start = performance.now();
    const res = await runIsolated(code, { timeoutMs: 5000 });
    const end = performance.now();
    setIsRunning(false);
    if (res.ok) {
      setExecutionTime(+(end - start).toFixed(2));
      const parts = [...res.logs];
      if (res.value) parts.push(res.value);
      setOutput(parts.length > 0 ? parts.join('\n') : '∅ (выполнено, вывода нет)');
      sounds.playSuccess();
    } else {
      sounds.playError();
      setOutput(`Error: ${res.error ?? 'неизвестная ошибка'}`);
      setExecutionTime(null);
    }
  };

  const copyCode = () => {
    sounds.playKeyClick();
    void copy(code);
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 backdrop-blur space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800 pb-4">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Code2 className="h-5 w-5 text-emerald-400" />
            Песочница Скриптов Termux (Live REPL)
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Изоляция: Web Worker без доступа к DOM страницы, таймаут 5 с — зависший цикл не
            блокирует вкладку
          </p>
        </div>

        <div className="flex items-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                sounds.playKeyClick();
                setCode(p.code);
                setOutput('');
              }}
              className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1 text-[11px] font-mono text-zinc-300 hover:text-white hover:border-emerald-500/40 transition-colors"
            >
              {p.name.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Editor Box */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
            <span>ИСХОДНЫЙ КОД:</span>
            <div className="flex items-center gap-2">
              <button
                onClick={copyCode}
                className="flex items-center gap-1 text-[11px] hover:text-white transition-colors"
              >
                {copyStatus === 'ok' ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>
                  {copyStatus === 'ok'
                    ? 'Скопировано'
                    : copyStatus === 'fail'
                      ? 'Не удалось'
                      : 'Скопировать'}
                </span>
              </button>
              <button
                onClick={() => {
                  sounds.playKeyClick();
                  setCode('');
                  setOutput('');
                }}
                className="flex items-center gap-1 text-[11px] hover:text-white transition-colors"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Очистить</span>
              </button>
            </div>
          </div>

          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            className="w-full h-64 rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 font-mono text-xs text-emerald-300 focus:border-emerald-500 focus:outline-none resize-none leading-relaxed"
          />

          <button
            onClick={runCode}
            disabled={isRunning}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 px-4 py-2.5 text-xs font-bold font-mono text-zinc-950 transition-all active:scale-98 shadow-md shadow-emerald-500/20"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {isRunning ? 'Выполняется в песочнице…' : 'Выполнить код (Run REPL)'}
          </button>
        </div>

        {/* Output Box */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
            <span>РЕЗУЛЬТАТ ИСПОЛНЕНИЯ:</span>
            {executionTime !== null && (
              <span className="text-emerald-400 text-[11px]">
                Время отклика: {executionTime} мс
              </span>
            )}
          </div>

          <div className="w-full h-64 rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 font-mono text-xs text-zinc-200 overflow-y-auto leading-relaxed whitespace-pre-wrap">
            {output ? (
              <span className="text-cyan-300">{output}</span>
            ) : (
              <span className="text-zinc-600 italic">
                Результат появится здесь после нажатия «Выполнить код»...
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
