export type ThemeId = 'termux' | 'cyberpunk' | 'dracula' | 'monokai' | 'matrix' | 'tokyonight';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  bg: string;
  surface: string;
  surfaceHover: string;
  border: string;
  accent: string;
  accentHover: string;
  text: string;
  textMuted: string;
  prompt: string;
  codeBg: string;
  glow: string;
}

export interface TerminalLine {
  id: string;
  type: 'input' | 'output' | 'system' | 'error' | 'success' | 'table';
  content: string;
  timestamp?: string;
  data?: any;
}

export interface ProcessItem {
  pid: number;
  user: string;
  cpu: number;
  mem: number;
  time: string;
  command: string;
}

export interface PayloadChunk {
  lineNum: number;
  data: string;
  checksum: string;
  valid: boolean;
  length: number;
}

export interface BenchmarkResult {
  score: number;
  architecture: number;
  performance: number;
  security: number;
  mobileTermux: number;
  visualQuality: number;
  grade: 'S+' | 'A' | 'B' | 'C' | 'D';
  strengths: string[];
  recommendations: string[];
  stats: {
    linesOfCode: number;
    cyclomaticComplexity: number;
    compressionRatio: string;
    memoryEfficiency: string;
  };
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: 'Легкий' | 'Средний' | 'Хардкор';
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  project: string;
  score: number;
  environment: string;
  badge: string;
  date: string;
}
