import { describe, it, expect, vi } from 'vitest';
import { runIsolated, WORKER_SOURCE, DEFAULT_TIMEOUT_MS } from './sandbox';

/** Фейковый Worker: отвечает в microtask (или молчит для теста таймаута). */
class FakeWorker {
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  terminate = vi.fn();
  constructor(private responder: (msg: { code: string }, worker: FakeWorker) => void) {}
  postMessage(msg: { code: string }) {
    queueMicrotask(() => this.responder(msg, this));
  }
}

describe('sandbox: WORKER_SOURCE', () => {
  it('использует postMessage и eval в изолированном scope', () => {
    expect(WORKER_SOURCE).toContain('postMessage');
    expect(WORKER_SOURCE).toContain('new Function');
    expect(WORKER_SOURCE).toContain('onmessage');
  });

  it('не обращается к DOM страницы', () => {
    expect(WORKER_SOURCE).not.toContain('document.');
    expect(WORKER_SOURCE).not.toContain('window.');
  });
});

describe('runIsolated', () => {
  it('успешный результат: значение и логи', async () => {
    const worker = new FakeWorker((_msg, w) => {
      w.onmessage?.({
        data: { ok: true, value: '16', logs: ['hi'] }
      } as MessageEvent);
    });
    const res = await runIsolated('Math.sqrt(256)', {
      workerFactory: () => worker as unknown as Worker
    });
    expect(res).toMatchObject({ ok: true, value: '16', logs: ['hi'] });
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('ошибка из worker возвращается с текстом', async () => {
    const worker = new FakeWorker((_msg, w) => {
      w.onmessage?.({
        data: { ok: false, value: '', logs: [], error: 'SyntaxError: oops' }
      } as MessageEvent);
    });
    const res = await runIsolated('!!!', {
      workerFactory: () => worker as unknown as Worker
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('SyntaxError: oops');
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('тихий worker приводит к таймауту с терминированием', async () => {
    const worker = new FakeWorker(() => {
      /* никогда не отвечает */
    });
    const res = await runIsolated('while(true){}', {
      timeoutMs: 25,
      workerFactory: () => worker as unknown as Worker
    });
    expect(res.ok).toBe(false);
    expect(res.timedOut).toBe(true);
    expect(res.error).toContain('25 мс');
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('без Worker (окружение без поддержки) — честный unavailable', async () => {
    const original = globalThis.Worker;
    // В jsdom Worker не реализован; на всякий случай подстрахуемся
    Reflect.deleteProperty(globalThis, 'Worker');
    try {
      const res = await runIsolated('1 + 1');
      expect(res.unavailable).toBe(true);
      expect(res.ok).toBe(false);
      expect(res.error).toContain('Web Worker');
    } finally {
      Reflect.set(globalThis, 'Worker', original);
    }
  });

  it('лаймаут по умолчанию — 3 секунды', () => {
    expect(DEFAULT_TIMEOUT_MS).toBe(3000);
  });
});
