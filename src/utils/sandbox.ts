/**
 * Изолированная песочница выполнения кода.
 *
 * Код исполняется в отдельном Web Worker (без доступа к DOM страницы),
 * с жёстким таймаутом: зависший цикл не замораживает вкладку.
 * Источник worker'а — строка, поэтому однофайловый бандл (vite-plugin-singlefile)
 * остаётся одним файлом без внешних ассетов.
 */

export interface SandboxResult {
  ok: boolean;
  /** Отформатированный результат выражения ('' — если результата нет). */
  value: string;
  /** Вывод console.log/print во время выполнения. */
  logs: string[];
  error?: string;
  timedOut?: boolean;
  unavailable?: boolean;
}

export type SandboxWorkerFactory = () => Worker;

export const DEFAULT_TIMEOUT_MS = 3000;

/** Источник worker'а: eval в изолированном глобальном scope + перехват console/print. */
export const WORKER_SOURCE = `
'use strict';
self.onmessage = function (event) {
  var post = self.postMessage.bind(self);
  var code = event.data && event.data.code;
  var logs = [];
  function fmt(v) {
    if (v === undefined) return '';
    if (typeof v === 'string') return v;
    try {
      var s = JSON.stringify(v, null, 2);
      return s === undefined ? String(v) : s;
    } catch (err) {
      return String(v);
    }
  }
  function print() {
    var parts = [];
    for (var i = 0; i < arguments.length; i++) parts.push(fmt(arguments[i]));
    logs.push(parts.join(' '));
    return undefined;
  }
  var fakeConsole = { log: print, info: print, warn: print, error: print, debug: print };
  try {
    var fn = new Function('print', 'console', 'code', 'return eval(code);');
    var value = fn(print, fakeConsole, code);
    post({ ok: true, value: fmt(value), logs: logs });
  } catch (err) {
    post({ ok: false, value: '', logs: logs, error: (err && err.message) ? err.message : String(err) });
  }
};
`;

function defaultFactory(): { worker: Worker; revoke: () => void } {
  const url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: 'text/javascript' }));
  return {
    worker: new Worker(url),
    revoke: () => URL.revokeObjectURL(url),
  };
}

function workerSupported(): boolean {
  return (
    typeof Worker !== 'undefined' &&
    typeof Blob !== 'undefined' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  );
}

export async function runIsolated(
  code: string,
  options: { timeoutMs?: number; workerFactory?: SandboxWorkerFactory } = {}
): Promise<SandboxResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  if (!options.workerFactory && !workerSupported()) {
    return {
      ok: false,
      value: '',
      logs: [],
      error: 'Песочница недоступна: браузер не поддерживает Web Worker.',
      unavailable: true,
    };
  }

  let revoke: (() => void) | null = null;
  let worker: Worker;
  if (options.workerFactory) {
    worker = options.workerFactory();
  } else {
    const created = defaultFactory();
    worker = created.worker;
    revoke = created.revoke;
  }

  return await new Promise<SandboxResult>((resolve) => {
    let settled = false;
    const finish = (result: SandboxResult) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      worker.terminate();
      if (revoke) revoke();
      resolve(result);
    };

    const timer = window.setTimeout(() => {
      finish({
        ok: false,
        value: '',
        logs: [],
        error: `Превышен лимит времени выполнения (${timeoutMs} мс).`,
        timedOut: true,
      });
    }, timeoutMs);

    worker.onmessage = (event: MessageEvent) => {
      const data = event.data as { ok?: boolean; value?: string; logs?: string[]; error?: string } | null;
      if (data && data.ok) {
        finish({ ok: true, value: String(data.value ?? ''), logs: data.logs ?? [] });
      } else {
        finish({
          ok: false,
          value: '',
          logs: data?.logs ?? [],
          error: String(data?.error ?? 'Неизвестная ошибка песочницы'),
        });
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      if (typeof event.preventDefault === 'function') event.preventDefault();
      finish({ ok: false, value: '', logs: [], error: event.message || 'Ошибка Web Worker' });
    };

    worker.postMessage({ code });
  });
}
