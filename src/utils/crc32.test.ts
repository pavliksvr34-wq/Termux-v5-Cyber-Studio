import { describe, it, expect } from 'vitest';
import { crc32, crc32Hex } from './crc32';
import { crc32 as zlibCrc32 } from 'node:zlib';

describe('crc32', () => {
  it('стандартное контрольное значение IEEE ("123456789")', () => {
    expect(crc32('123456789')).toBe(0xcbf43926);
  });

  it('пустая строка даёт 0', () => {
    expect(crc32('')).toBe(0);
  });

  it('hex-формат с ведущими нулями', () => {
    expect(crc32Hex('123456789')).toBe('0xCBF43926');
    expect(crc32Hex('')).toBe('0x00000000');
  });

  it('совпадает с node:zlib.crc32 для кириллицы и base64', () => {
    const samples = [
      'Проверка UTF-8 строки',
      '001QlpoOTFBWSZTWduuQYMANan//+52ZiFz',
      'смесь ascii + кириллица + ~тильда'
    ];
    for (const s of samples) {
      expect(crc32(s)).toBe(zlibCrc32(s));
    }
  });
});
