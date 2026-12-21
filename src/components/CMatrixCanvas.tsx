import React, { useEffect, useRef } from 'react';

interface CMatrixCanvasProps {
  color?: string;
  density?: number;
  speed?: number;
  onExit?: () => void;
  fullScreen?: boolean;
}

export const CMatrixCanvas: React.FC<CMatrixCanvasProps> = ({
  color = '#00ff41',
  density = 0.95,
  speed = 33,
  onExit,
  fullScreen = false
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = canvas.parentElement?.clientWidth || window.innerWidth);
    let height = (canvas.height = canvas.parentElement?.clientHeight || window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.parentElement?.clientWidth || window.innerWidth;
      height = canvas.height = canvas.parentElement?.clientHeight || window.innerHeight;
      // Пересобираем колонки под новый размер: дождь покрывает всю ширину
      const cols = Math.max(1, Math.floor(width / fontSize));
      if (cols > drops.length) {
        for (let i = drops.length; i < cols; i++) {
          drops.push(Math.floor(Math.random() * -50));
        }
      } else if (cols < drops.length) {
        drops.length = cols;
      }
    };

    window.addEventListener('resize', handleResize);

    const chars = '0123456789ABCDEFｦｱｳｴｵｶｷｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜQWERTYUIOPASDFGHJKLZXCVBNMФБГДЖИЛПЦЧШЩЪЫЭЮЯ';
    const fontSize = 14;
    const columns = Math.floor(width / fontSize);
    const drops: number[] = Array.from({ length: columns }, () => Math.floor(Math.random() * -50));

    let lastTime = 0;

    const render = (currentTime: number) => {
      if (currentTime - lastTime > speed) {
        lastTime = currentTime;

        // translucent background to show fade trails
        ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
        ctx.fillRect(0, 0, width, height);

        ctx.font = `${fontSize}px "Fira Code", monospace`;

        for (let i = 0; i < drops.length; i++) {
          const text = chars.charAt(Math.floor(Math.random() * chars.length));
          const x = i * fontSize;
          const y = drops[i] * fontSize;

          // Head of drop is bright white
          ctx.fillStyle = '#ffffff';
          ctx.fillText(text, x, y);

          // Trail is colored
          ctx.fillStyle = color;
          ctx.fillText(chars.charAt(Math.floor(Math.random() * chars.length)), x, y - fontSize);

          if (y > height && Math.random() > density) {
            drops[i] = 0;
          }
          drops[i]++;
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'q' || e.key === 'Escape') {
        if (onExit) onExit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [color, density, speed, onExit]);

  return (
    <div className={`relative w-full h-full overflow-hidden ${fullScreen ? 'fixed inset-0 z-50 bg-black' : ''}`}>
      <canvas ref={canvasRef} className="block w-full h-full" />
      {onExit && (
        <button
          onClick={onExit}
          className="absolute top-4 right-4 z-10 px-3 py-1.5 bg-zinc-900/90 hover:bg-zinc-800 text-emerald-400 border border-emerald-500/40 rounded text-xs font-mono backdrop-blur transition-all shadow-lg shadow-emerald-950/50"
        >
          [ESC] Выйти из CMatrix
        </button>
      )}
    </div>
  );
};
