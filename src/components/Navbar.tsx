import React, { useState, useEffect, useRef } from 'react';
import { AppTab, ThemeConfig, ThemeId } from '../types';
import { THEMES } from '../utils/themes';
import { sounds } from '../utils/audio';
import {
  Terminal,
  Binary,
  Trophy,
  Hammer,
  Volume2,
  VolumeX,
  Palette,
  Sparkles,
  Menu,
  X
} from 'lucide-react';

interface NavbarProps {
  activeTab: AppTab;
  onTabChange: (tabId: AppTab) => void;
  currentTheme: ThemeConfig;
  onThemeChange: (themeId: ThemeId) => void;
  onToggleMatrix: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onTabChange,
  currentTheme,
  onThemeChange,
  onToggleMatrix
}) => {
  const [isMuted, setIsMuted] = useState<boolean>(sounds.muted);
  const [showThemeMenu, setShowThemeMenu] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const themeMenuRef = useRef<HTMLDivElement | null>(null);

  // Закрытие меню тем по клику вне и по Escape
  useEffect(() => {
    if (!showThemeMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setShowThemeMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowThemeMenu(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [showThemeMenu]);

  const toggleSound = () => {
    const muted = sounds.toggleMuted();
    setIsMuted(muted);
    if (!muted) {
      sounds.playKeyClick();
    }
  };

  const navItems = [
    { id: 'terminal', label: 'Терминал Termux', icon: Terminal, badge: 'CLI' },
    { id: 'inspect', label: 'Анализатор v5.b64', icon: Binary, badge: '50 chunks' },
    { id: 'arena', label: '«Кто Лучше?»', icon: Trophy, badge: 'Битва' },
    { id: 'build', label: 'Сборщик Проектов', icon: Hammer, badge: 'Build Hub' }
  ] as const;

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
        {/* Brand / Title */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onTabChange('terminal')}
            aria-label="Открыть терминал"
            className="cursor-pointer flex items-center gap-2.5 group bg-transparent border-0 p-0 text-left"
          >
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center font-mono font-black text-sm shadow-lg transition-transform group-hover:scale-105"
              style={{
                backgroundColor: currentTheme.surface,
                border: `1px solid ${currentTheme.border}`,
                color: currentTheme.accent,
                boxShadow: `0 0 15px ${currentTheme.glow}`
              }}
            >
              &gt;_
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-white font-mono text-sm sm:text-base">
                  TERMUX<span style={{ color: currentTheme.accent }}>.v5</span>
                </span>
                <span className="hidden sm:inline-block rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-mono text-emerald-400">
                  ARM64 Online
                </span>
              </div>
              <p className="text-[10px] text-zinc-400 font-mono hidden sm:block">
                Сборка ~/v5.b64 • «Кто сделает лучше?»
              </p>
            </div>
          </button>
        </div>

        {/* Desktop Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1.5 font-mono text-xs">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  sounds.playKeyClick();
                  onTabChange(item.id);
                }}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2 transition-all ${
                  isActive
                    ? 'font-bold shadow-md'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                }`}
                style={
                  isActive
                    ? {
                        backgroundColor: currentTheme.surface,
                        border: `1px solid ${currentTheme.border}`,
                        color: currentTheme.accent,
                        boxShadow: `0 0 10px ${currentTheme.glow}`
                      }
                    : {}
                }
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {item.badge && (
                  <span className="rounded bg-zinc-800/80 px-1.5 py-0.5 text-[9px] text-zinc-400">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Controls: Matrix FX, Sound, Theme, Mobile toggle */}
        <div className="flex items-center gap-2">
          {/* Matrix Falling Rain Quick Toggle */}
          <button
            onClick={() => {
              sounds.playMatrixBeep();
              onToggleMatrix();
            }}
            title="Запустить эффект Матрицы (cmatrix)"
            aria-label="Запустить эффект Матрицы (cmatrix)"
            className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 hover:bg-zinc-800 px-3 py-1.5 text-xs font-mono text-emerald-400 transition-all active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">cmatrix</span>
          </button>

          {/* Sound Toggle */}
          <button
            onClick={toggleSound}
            title={isMuted ? 'Включить звук' : 'Выключить звук'}
            aria-label={isMuted ? 'Включить звук' : 'Выключить звук'}
            aria-pressed={isMuted}
            className="p-2 rounded-xl border border-zinc-800 bg-zinc-900/80 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all active:scale-95"
          >
            {isMuted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
          </button>

          {/* Theme Switcher */}
          <div className="relative" ref={themeMenuRef}>
            <button
              onClick={() => {
                sounds.playKeyClick();
                setShowThemeMenu(!showThemeMenu);
              }}
              title="Выбрать цветовую тему"
              aria-label="Выбрать цветовую тему"
              aria-expanded={showThemeMenu}
              className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-xl border border-zinc-800 bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 transition-all active:scale-95"
            >
              <Palette className="h-4 w-4" style={{ color: currentTheme.accent }} />
              <span className="text-xs font-mono hidden sm:inline">{currentTheme.name}</span>
            </button>

            {showThemeMenu && (
              <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-zinc-800 bg-zinc-950 p-2 shadow-2xl z-50 font-mono text-xs space-y-1">
                <div className="px-2 py-1 text-[10px] text-zinc-500 font-bold uppercase">Темы Termux:</div>
                {Object.values(THEMES).map((th) => (
                  <button
                    key={th.id}
                    onClick={() => {
                      sounds.playKeyClick();
                      onThemeChange(th.id);
                      setShowThemeMenu(false);
                    }}
                    className="w-full flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left hover:bg-zinc-900 transition-colors"
                  >
                    <span style={{ color: th.text }}>{th.name}</span>
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: th.accent }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden p-2 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-zinc-800 bg-zinc-950 px-4 py-3 space-y-2 font-mono text-xs">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  sounds.playKeyClick();
                  onTabChange(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between rounded-xl p-3 ${
                  isActive
                    ? 'bg-zinc-900 text-emerald-400 border border-emerald-500/30 font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </div>
                <span className="text-[10px] bg-zinc-800 px-2 py-0.5 rounded text-zinc-400">
                  {item.badge}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};
