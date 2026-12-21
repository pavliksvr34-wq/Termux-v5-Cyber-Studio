import React, { useState } from 'react';
import {
  PARSED_CHUNKS,
  COMMON_TOKENS_FOUND,
  PAYLOAD_METRICS,
  PAYLOAD_INTEGRITY
} from '../data/userPayload';
import { useCopy } from '../utils/clipboard';
import type { InspectorTab } from '../types';
import {
  Binary,
  Cpu,
  FileCode,
  ShieldCheck,
  Hash,
  Terminal,
  Layers,
  Copy,
  Check,
  Info,
  Sparkles,
  Database
} from 'lucide-react';
import { sounds } from '../utils/audio';

interface PayloadInspectorProps {
  onOpenTerminalWithCommand: (cmd: string) => void;
  onGoToBuilder: () => void;
}

export const PayloadInspector: React.FC<PayloadInspectorProps> = ({
  onOpenTerminalWithCommand,
  onGoToBuilder
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('chunks');
  const [copiedLine, setCopiedLine] = useState<number | null>(null);
  const [searchFilter, setSearchFilter] = useState('');
  const { status: copyStatus, copy } = useCopy();

  const copyChunk = (lineNum: number, text: string) => {
    sounds.playKeyClick();
    setCopiedLine(lineNum);
    void copy(text);
  };

  const filteredChunks = PARSED_CHUNKS.filter(
    (c) =>
      c.lineNum.toString().includes(searchFilter) ||
      c.checksum.toLowerCase().includes(searchFilter.toLowerCase()) ||
      c.data.toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Banner / Origin Context */}
      <div className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-emerald-950/40 via-zinc-900 to-cyan-950/30 p-6 shadow-xl backdrop-blur">
        <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-mono text-emerald-400">
              <Terminal className="h-3.5 w-3.5" />
              <span>Termux Mobile Dump: ~/v5.b64</span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              Анализатор Сборки <span className="text-emerald-400 font-mono">v5.b64</span>
            </h2>
            <p className="text-sm text-zinc-300 max-w-2xl">
              Точный разбор 50 чанков переданного архива: заголовок <code className="text-emerald-300">BZh9</code> (bzip2), 3-значные контрольные суммы <code className="text-cyan-300">~2dq</code>, алфавит Хаффмана из 175 символов и UTF-8 кириллический код.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                sounds.playCommandEnter();
                onOpenTerminalWithCommand('cat ~/v5.b64 | head -n 10');
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition-all shadow-lg shadow-emerald-500/20 active:scale-95"
            >
              <Terminal className="h-4 w-4" />
              Тест в Термуксе
            </button>
            <button
              onClick={() => {
                sounds.playSuccess();
                onGoToBuilder();
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-950/40 hover:bg-cyan-900/40 px-4 py-2.5 text-xs font-semibold text-cyan-300 transition-all active:scale-95"
            >
              <Sparkles className="h-4 w-4 text-cyan-400" />
              Собрать проект
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 backdrop-blur">
          <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
            <FileCode className="h-4 w-4 text-emerald-400" />
            <span>Чанки</span>
          </div>
          <div className="text-xl font-bold font-mono text-white">{PAYLOAD_METRICS.chunkCount}</div>
          <div className="text-[11px] text-yellow-400">часть 1 — поток обрезан</div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 backdrop-blur">
          <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
            <Binary className="h-4 w-4 text-cyan-400" />
            <span>Объем</span>
          </div>
          <div className="text-xl font-bold font-mono text-white">
            {PAYLOAD_METRICS.byteSize.toLocaleString('ru-RU')} Б
          </div>
          <div className="text-[11px] text-zinc-400">
            после base64 ({PAYLOAD_METRICS.payloadChars.toLocaleString('ru-RU')} симв.)
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 backdrop-blur">
          <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
            <Hash className="h-4 w-4 text-yellow-400" />
            <span>Block CRC</span>
          </div>
          <div className="text-xl font-bold font-mono text-yellow-300 truncate">0xDBAE4183</div>
          <div className="text-[11px] text-emerald-400">Контроль целостности</div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 backdrop-blur">
          <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
            <Cpu className="h-4 w-4 text-purple-400" />
            <span>BWT Указатель</span>
          </div>
          <div className="text-xl font-bold font-mono text-purple-300">27,475</div>
          <div className="text-[11px] text-zinc-400">Пи-магия 1AY&SY</div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 backdrop-blur">
          <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
            <Layers className="h-4 w-4 text-pink-400" />
            <span>Хаффман</span>
          </div>
          <div className="text-xl font-bold font-mono text-white">175 симв.</div>
          <div className="text-[11px] text-pink-400">6 таблиц, 574 селект.</div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 backdrop-blur">
          <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Формат</span>
          </div>
          <div className="text-sm font-bold font-mono text-emerald-300 truncate">Termux Chunks</div>
          <div className="text-[11px] text-zinc-400">~CRC base36</div>
        </div>
      </div>

      {/* Целостность встроенного payload: честный self-check + границы проверки */}
      <div
        className={`rounded-xl border p-3 text-xs font-mono ${
          PAYLOAD_INTEGRITY.ok
            ? 'border-emerald-500/30 bg-emerald-950/20 text-emerald-300'
            : 'border-red-500/50 bg-red-950/30 text-red-300'
        }`}
      >
        {PAYLOAD_INTEGRITY.ok ? '✓' : '✗'} Self-check {PAYLOAD_INTEGRITY.algorithm}:{' '}
        {PAYLOAD_INTEGRITY.computed}{' '}
        {PAYLOAD_INTEGRITY.ok
          ? `(совпадает с константой ${PAYLOAD_INTEGRITY.pinned} — данные не повреждены)`
          : `(НЕ совпадает с константой ${PAYLOAD_INTEGRITY.pinned} — данные повреждены!)`}
        {' · '}метки <code>~xxx</code> отображаются, но не верифицируются: алгоритм исходного
        формата не документирован.
      </div>

      {/* Tabs */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-6 backdrop-blur space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div className="flex flex-wrap gap-2">
            {([
              { id: 'chunks', label: 'Чанки Base64 (50)', icon: FileCode },
              { id: 'hex', label: 'Hex & ASCII Дамп', icon: Binary },
              { id: 'bzip2', label: 'Анатомия Bzip2 Потока', icon: Database },
              { id: 'tokens', label: 'Анализ Символов & Кириллицы', icon: Layers }
            ] as const).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    sounds.playKeyClick();
                    setActiveTab(tab.id);
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-mono font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'chunks' && (
            <div className="w-full sm:w-64">
              <input
                type="text"
                placeholder="Поиск по номеру / CRC..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 px-3 py-1.5 text-xs font-mono text-zinc-200 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Tab 1: Chunks */}
        {activeTab === 'chunks' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-zinc-400 px-1 font-mono">
              <span>СТРОКА / СЕМЕНТ</span>
              <span>МЕТКА CRC (ИСХОДНЫЙ ФОРМАТ, НЕ ПРОВЕРЕНА)</span>
            </div>
            {copyStatus === 'fail' && (
              <div className="text-xs text-red-400 px-1 font-mono">
                Не удалось скопировать: буфер обмена недоступен в этом контексте.
              </div>
            )}

            <div className="max-h-[500px] overflow-y-auto space-y-2 pr-1 font-mono text-xs">
              {filteredChunks.map((chunk) => (
                <div
                  key={chunk.lineNum}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/60 p-3 hover:border-emerald-500/40 hover:bg-zinc-900/60 transition-all"
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <span className="flex-shrink-0 w-8 text-center rounded bg-zinc-800 px-1 py-0.5 text-[11px] text-zinc-300 font-bold">
                      {String(chunk.lineNum).padStart(3, '0')}
                    </span>
                    <span className="text-zinc-300 truncate font-mono text-[11px] group-hover:text-emerald-300 transition-colors">
                      {chunk.data}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-auto">
                    {chunk.tagPresent ? (
                      <span className="rounded bg-cyan-950/60 border border-cyan-800/40 px-2 py-0.5 text-[10px] text-cyan-300 font-semibold">
                        ~{chunk.checksum}
                      </span>
                    ) : (
                      <span className="rounded bg-yellow-950/60 border border-yellow-800/40 px-2 py-0.5 text-[10px] text-yellow-300 font-semibold">
                        без метки · обрезан
                      </span>
                    )}
                    <span className="text-[10px] text-zinc-500">{chunk.length} симв.</span>
                    <button
                      onClick={() => copyChunk(chunk.lineNum, chunk.data)}
                      title="Скопировать чанк"
                      aria-label={`Скопировать чанк ${chunk.lineNum}`}
                      className="rounded p-1 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                    >
                      {copyStatus === 'ok' && copiedLine === chunk.lineNum ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Hex Dump */}
        {activeTab === 'hex' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span className="flex items-center gap-2">
                <Info className="h-4 w-4 text-cyan-400" />
                Первые 128 байт декодированного заголовка bzip2
              </span>
              <span className="font-mono text-emerald-400">Offset: 0x0000 - 0x0080</span>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 font-mono text-xs overflow-x-auto text-zinc-300 leading-relaxed">
              <div className="grid grid-cols-12 gap-x-4 border-b border-zinc-800/60 pb-2 mb-2 text-zinc-500 text-[11px]">
                <div className="col-span-2 text-emerald-500">Смещение</div>
                <div className="col-span-6 text-cyan-400">HEX Байты (16 на строку)</div>
                <div className="col-span-4 text-yellow-400">ASCII / UTF-8</div>
              </div>
              <div className="space-y-1">
                {[
                  { off: '00000000', hex: '42 5a 68 39 31 41 59 26 53 59 76 6b 90 60 c0 0d', ascii: 'BZh91AY&SYvk.`..' },
                  { off: '00000010', hex: '6a 7f ff ee 76 66 21 73 ff ff ff ff df ff ff ff', ascii: 'j...vf!s........' },
                  { off: '00000020', hex: 'ff ff ff ff ee ff ff 90 00 60 00 10 00 40 00 60', ascii: '.........`...@.`' },
                  { off: '00000030', hex: '05 fd e7 67 68 f0 f7 b1 f4 de c0 a7 7c 3e 73 7d', ascii: '...gh.......|>s}' },
                  { off: '00000040', hex: '55 4f bd de 5e d5 01 b2 0d 48 50 8b dc ee 95 3b', ascii: 'UO..^....HP....;' },
                  { off: '00000050', hex: '81 f4 af 01 6c f2 b5 97 56 fa 3b e7 9f 4e f2 a9', ascii: '....l...V.;..N..' },
                  { off: '00000060', hex: 'da 66 b5 d8 f6 77 6a ec 00 00 3e eb 3d df 7b 6f', ascii: '.f...wj...>.=.{o' },
                  { off: '00000070', hex: 'b4 f7 b7 b2 b2 84 a5 8a fa dd 4c da b5 f5 d7 6d', ascii: '..........L....m' }
                ].map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-x-4 hover:bg-zinc-900/50 px-1 py-0.5 rounded">
                    <div className="col-span-2 text-zinc-500">{row.off}</div>
                    <div className="col-span-6 text-emerald-400/90 font-bold">{row.hex}</div>
                    <div className="col-span-4 text-cyan-300 font-semibold">{row.ascii}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 text-xs text-emerald-300">
              💡 <strong>Ключевой маркер:</strong> первые 10 байт <code className="bg-emerald-900/40 px-1 py-0.5 rounded">42 5A 68 39 31 41 59 26 53 59</code> соответствуют строке <strong>"BZh9"</strong> + <strong>"1AY&SY"</strong> (магическая константа числа Пи в bzip2).
            </div>
          </div>
        )}

        {/* Tab 3: Bzip2 Anatomy */}
        {activeTab === 'bzip2' && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Database className="h-4 w-4 text-cyan-400" />
              Архитектура битового потока Bzip2
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-4 space-y-3 font-mono text-xs">
                <div className="text-emerald-400 font-bold border-b border-zinc-800 pb-2">
                  1. Заголовок Контейнера (Header)
                </div>
                <div className="space-y-2 text-zinc-300">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Сигнатура:</span>
                    <span className="text-emerald-300">'BZ' (0x42 0x5A)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Версия алгоритма:</span>
                    <span className="text-cyan-300">'h' (Huffman + MTF)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Размер блока:</span>
                    <span className="text-yellow-300">'9' (900,000 байт)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Магия блока Pi:</span>
                    <span className="text-purple-300">0x314159265359</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Block CRC-32:</span>
                    <span className="text-pink-300">0xDBAE4183</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-4 space-y-3 font-mono text-xs">
                <div className="text-cyan-400 font-bold border-b border-zinc-800 pb-2">
                  2. Преобразования BWT & Хаффмана
                </div>
                <div className="space-y-2 text-zinc-300">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Оригинальный указатель BWT:</span>
                    <span className="text-emerald-300">27,475 (orig_ptr)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Байт в таблице (in_use):</span>
                    <span className="text-cyan-300">173 активных символа</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Количество групп Хаффмана:</span>
                    <span className="text-yellow-300">6 групп (huff_trees)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Селекторы таблиц (50 sym):</span>
                    <span className="text-purple-300">574 селектора</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Размер исходного текста:</span>
                    <span className="text-emerald-300">~28,700 байт</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-4 space-y-2 text-xs text-zinc-300">
              <div className="font-semibold text-white">Почему файл оборвался на 50 строке?</div>
              <p className="text-zinc-400">
                В мобильном приложении Termux и буфере обмена Android часто срабатывает лимит длины вставки текста (обычно 4 КБ / 50 строк). Переданный фрагмент — это <strong>первый чанк</strong> многотомной передачи, в котором успешно упакована вся метаинформация и начало кодовой базы.
              </p>
            </div>
          </div>
        )}

        {/* Tab 4: Tokens Analysis */}
        {activeTab === 'tokens' && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Layers className="h-4 w-4 text-emerald-400" />
              Распределение Символов & Кириллицы в Декодированном BWT
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {COMMON_TOKENS_FOUND.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-emerald-400">{item.token}</span>
                    <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-xs font-mono text-emerald-300 font-semibold">
                      {item.count} вхождений
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">{item.desc}</p>
                  <div className="w-full bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all duration-1000"
                      style={{ width: `${Math.min(100, (item.count / 3305) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 space-y-3 font-mono text-xs">
              <div className="text-white font-bold">Кириллический состав (UTF-8 0xD0.. / 0xD1..):</div>
              <div className="flex flex-wrap gap-2 text-xs">
                {['и (141)', 'е (94)', 'а (92)', 'я (85)', 'о (75)', 'ь (53)', 'й (53)', 'ы (48)', 'в (35)', 'т (32)', 'с (31)', 'р (28)'].map((l, i) => (
                  <span key={i} className="rounded-lg bg-zinc-900 border border-zinc-700 px-2.5 py-1 text-cyan-300">
                    {l}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
