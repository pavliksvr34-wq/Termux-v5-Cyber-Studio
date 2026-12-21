import { useState, useRef, useCallback, useEffect } from 'react';
import { AppTab, ThemeId } from './types';
import { THEMES } from './utils/themes';
import { readStoredChoice, writeStored } from './utils/persistence';
import { PAYLOAD_METRICS } from './data/userPayload';
import { Navbar } from './components/Navbar';
import { TerminalView } from './components/TerminalView';
import { PayloadInspector } from './components/PayloadInspector';
import { DuelArena } from './components/DuelArena';
import { BuildHub } from './components/BuildHub';
import { LivePlayground } from './components/LivePlayground';
import { CMatrixCanvas } from './components/CMatrixCanvas';
import { sounds } from './utils/audio';
import {
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';

const APP_TABS: readonly AppTab[] = ['arena', 'terminal', 'inspect', 'build'];
const THEME_IDS = Object.keys(THEMES) as ThemeId[];

interface PendingCommand {
  text: string;
  nonce: number;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    readStoredChoice('cv5.tab', APP_TABS, 'arena')
  );
  const [themeId, setThemeId] = useState<ThemeId>(() =>
    readStoredChoice('cv5.theme', THEME_IDS, 'termux')
  );
  const [showMatrixOverlay, setShowMatrixOverlay] = useState<boolean>(false);
  const [pendingCommand, setPendingCommand] = useState<PendingCommand | null>(null);
  const nonceRef = useRef(0);

  useEffect(() => writeStored('cv5.tab', activeTab), [activeTab]);
  useEffect(() => writeStored('cv5.theme', themeId), [themeId]);

  const currentTheme = THEMES[themeId];

  const handleOpenTerminalWithCmd = (cmd: string) => {
    nonceRef.current += 1;
    setPendingCommand({ text: cmd, nonce: nonceRef.current });
    setActiveTab('terminal');
  };

  const consumePendingCommand = useCallback(() => setPendingCommand(null), []);

  return (
    <div
      className="min-h-screen flex flex-col transition-colors duration-300"
      style={{ backgroundColor: currentTheme.bg, color: currentTheme.text }}
    >
      {/* Fullscreen Matrix Rain Animation if triggered */}
      {showMatrixOverlay && (
        <CMatrixCanvas
          fullScreen
          color={currentTheme.accent}
          onExit={() => setShowMatrixOverlay(false)}
        />
      )}

      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
        }}
        currentTheme={currentTheme}
        onThemeChange={(newTheme) => setThemeId(newTheme)}
        onToggleMatrix={() => setShowMatrixOverlay(true)}
      />

      {/* Quick Status Bar */}
      <div className="border-b border-zinc-800/80 bg-zinc-950/40 px-4 py-2">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>TERMUX-V5 ACTIVE</span>
            </span>
            <span className="text-zinc-500">|</span>
            <span className="text-zinc-400">ARCH: ARM64-V8A</span>
            <span className="text-zinc-500 hidden sm:inline">|</span>
            <span className="text-zinc-400 hidden sm:inline">
              PAYLOAD: {PAYLOAD_METRICS.fileName} ({(PAYLOAD_METRICS.byteSize / 1000).toFixed(2)} KB)
            </span>
          </div>

          <div className="flex items-center gap-3 text-zinc-400">
            <span className="text-cyan-400">CRC: {PAYLOAD_METRICS.blockCrc}</span>
            <span className="text-zinc-500">|</span>
            <span className="text-yellow-400">СБОРКА: «КТО ЛУЧШЕ» S+</span>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
        {/* Module Content */}
        {activeTab === 'arena' && <DuelArena />}

        {activeTab === 'terminal' && (
          <TerminalView
            theme={currentTheme}
            onRunCMatrix={() => setShowMatrixOverlay(true)}
            onSwitchTab={(tab) => setActiveTab(tab)}
            initialCommand={pendingCommand}
            onCommandConsumed={consumePendingCommand}
          />
        )}

        {activeTab === 'inspect' && (
          <PayloadInspector
            onOpenTerminalWithCommand={handleOpenTerminalWithCmd}
            onGoToBuilder={() => setActiveTab('build')}
          />
        )}

        {activeTab === 'build' && <BuildHub />}

        {/* Live Playground / Mini Code REPL */}
        <div className="pt-4">
          <LivePlayground />
        </div>

        {/* Origin Explanation Card */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-6 space-y-3 font-mono text-xs text-zinc-300 backdrop-blur">
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
            <ShieldCheck className="h-4 w-4" />
            <span>О проекте и происхождении чанков v5.b64</span>
          </div>
          <p className="leading-relaxed text-zinc-400">
            Этот проект создан в ответ на вызов <em>«Напишите кто лучше сделает интереснее и качественнее, собиралось через термукс»</em>.
            Мы взяли переданный дамп <code>~/v5.b64</code> (сжатый потоком Bzip2 с Пи-константой <code>0x314159265359</code> и кодировкой Base64 с контрольными суммами <code>~2dq</code>), проанализировали внутреннюю структуру преобразования Барроуза-Уиллера и построили вокруг него полноценный виртуальный комплекс Termux: с настоящим терминалом, интерактивными алгоритмическими дуэлями, компилятором сборок и сканером качества!
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2 text-[11px] text-zinc-500">
            <span className="flex items-center gap-1 text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              100% клиентский запуск
            </span>
            <span>•</span>
            <span className="text-zinc-400">Web Audio API синтез</span>
            <span>•</span>
            <span className="text-zinc-400">Tailwind CSS & React 19</span>
            <span>•</span>
            <span className="text-zinc-400">Автономность и скорость</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-800/80 bg-zinc-950/90 py-6 px-4 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-zinc-400">
          <div className="flex items-center gap-2">
            <span className="font-bold text-white">Termux v5 Cyber-Studio</span>
            <span className="text-zinc-600">/</span>
            <span>«Кто сделает лучше?» Edition</span>
          </div>

          <div className="flex items-center gap-4 text-[11px]">
            <button
              onClick={() => {
                sounds.playKeyClick();
                setActiveTab('terminal');
              }}
              className="hover:text-emerald-400 transition-colors"
            >
              Терминал
            </button>
            <button
              onClick={() => {
                sounds.playKeyClick();
                setActiveTab('inspect');
              }}
              className="hover:text-cyan-400 transition-colors"
            >
              Анализатор v5
            </button>
            <button
              onClick={() => {
                sounds.playKeyClick();
                setActiveTab('arena');
              }}
              className="hover:text-yellow-400 transition-colors"
            >
              Арена Качества
            </button>
            <button
              onClick={() => {
                sounds.playKeyClick();
                setActiveTab('build');
              }}
              className="hover:text-pink-400 transition-colors"
            >
              Сборщик
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
