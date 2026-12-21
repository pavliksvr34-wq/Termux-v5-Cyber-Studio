/** Безопасный доступ к localStorage: в приватных режимах/запрещённых контекстах не бросает. */

export function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // приватный режим или квота — молча игнорируем
  }
}

export function readStoredChoice<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const raw = readStored(key);
  return raw !== null && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
}

export function readStoredBool(key: string, fallback: boolean): boolean {
  const raw = readStored(key);
  if (raw === null) return fallback;
  return raw === '1';
}
