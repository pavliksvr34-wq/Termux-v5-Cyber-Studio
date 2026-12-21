import { describe, it, expect } from 'vitest';
import {
  RAW_PAYLOAD_STRING,
  PARSED_CHUNKS,
  PAYLOAD_METRICS,
  PAYLOAD_INTEGRITY,
  parsePayloadChunks
} from './userPayload';

describe('userPayload: разбор чанков', () => {
  it('содержит ровно 50 чанков с последовательными номерами 1..50', () => {
    expect(PARSED_CHUNKS).toHaveLength(50);
    expect(PARSED_CHUNKS.map((c) => c.lineNum)).toEqual(
      Array.from({ length: 50 }, (_, i) => i + 1)
    );
  });

  it('каждый чанк: непустые данные и корректный формат', () => {
    for (const chunk of PARSED_CHUNKS) {
      expect(chunk.length, `чанк ${chunk.lineNum}`).toBeGreaterThan(0);
      expect(chunk.valid, `чанк ${chunk.lineNum}`).toBe(true);
    }
  });

  it('чанки 1..49 имеют 3-значную base36-метку, чанк 50 — без метки (обрезанный поток)', () => {
    for (const chunk of PARSED_CHUNKS.slice(0, 49)) {
      expect(chunk.tagPresent, `чанк ${chunk.lineNum}`).toBe(true);
      expect(chunk.checksum).toMatch(/^[a-z0-9]{3}$/);
    }
    const last = PARSED_CHUNKS[49];
    expect(last.tagPresent).toBe(false);
    expect(last.checksum).toBe('');
    expect(last.valid).toBe(true);
  });

  it('исходная строка payload не содержит двойных переводов строк и начинается с 001', () => {
    expect(RAW_PAYLOAD_STRING.startsWith('001')).toBe(true);
    expect(RAW_PAYLOAD_STRING.split('\n')).toHaveLength(50);
  });
});

describe('userPayload: self-check целостности', () => {
  it('CRC32 встроенного payload совпадает с зафиксированной константой', () => {
    expect(PAYLOAD_INTEGRITY.ok).toBe(true);
    expect(PAYLOAD_INTEGRITY.computed).toBe(PAYLOAD_INTEGRITY.pinned);
  });

  it('метрики согласованы с разобранными чанками', () => {
    expect(PAYLOAD_METRICS.chunkCount).toBe(PARSED_CHUNKS.length);
    expect(PAYLOAD_METRICS.payloadChars).toBe(
      PARSED_CHUNKS.reduce((acc, c) => acc + c.length, 0)
    );
    expect(PAYLOAD_METRICS.byteSize).toBe(
      Math.floor(PAYLOAD_METRICS.payloadChars * 3 / 4)
    );
    // Защита от случайной порчи данных в репозитории:
    expect(PAYLOAD_METRICS.payloadChars).toBe(3590);
  });
});

describe('parsePayloadChunks: валидация формата', () => {
  it('строка без тильды и данных невалидна', () => {
    expect(parsePayloadChunks('001')[0].valid).toBe(false);
    expect(parsePayloadChunks('001~')[0].valid).toBe(false);
  });

  it('метка неверной длины делает чанк невалидным', () => {
    const [chunk] = parsePayloadChunks('001abc~xy');
    expect(chunk.valid).toBe(false);
    expect(chunk.tagPresent).toBe(true);
  });

  it('валидная строка с меткой разбирается корректно', () => {
    const [chunk] = parsePayloadChunks('002abc~xyz');
    expect(chunk).toMatchObject({
      lineNum: 2,
      data: 'abc',
      checksum: 'xyz',
      tagPresent: true,
      valid: true,
      length: 3
    });
  });

  it('чанк без метки (обрезанный хвост) остаётся валидным форматно', () => {
    const [chunk] = parsePayloadChunks('050tail');
    expect(chunk.valid).toBe(true);
    expect(chunk.tagPresent).toBe(false);
  });

  it('строка без 3-значного префикса помечается невалидной', () => {
    const [chunk] = parsePayloadChunks('12abc~xyz');
    expect(chunk.valid).toBe(false);
  });
});
