import { useCallback, useEffect, useRef, useState } from 'react';

/** Копирование текста с фолбэком для небезопасных контекстов (http, file://). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // нет разрешения или запрещён политикой — пробуем фолбэк
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export type CopyStatus = 'idle' | 'ok' | 'fail';

/** Хук копирования: статус 'ok'/'fail' с автосбросом; индикация честная (только после успеха). */
export function useCopy(resetMs = 1800) {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  const copy = useCallback(
    async (text: string) => {
      const ok = await copyText(text);
      setStatus(ok ? 'ok' : 'fail');
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setStatus('idle'), resetMs);
      return ok;
    },
    [resetMs]
  );

  return { status, copy };
}
