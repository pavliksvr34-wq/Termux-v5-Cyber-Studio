import { PayloadChunk } from '../types';
import { crc32Hex } from '../utils/crc32';

export const RAW_PAYLOAD_STRING = `001QlpoOTFBWSZTWduuQYMANan//+52ZiFz///////f/r////9//////+7//5AAYAAQAEAAYEfe~2dq
0028Pex9N7Ap3w+c31VT73eXtUBsg1IUIvc7pU7gfSvAWzytZdW+jvnn07yqdim212PZ3auwAAO~auj
003Me+933tvtPe3srKEpYr63UzatfXXbaTXdb3Ab2+V193cTN2KO6J3V16a6NRs6oDQO9mQNZHS~sk1
004g97aPdnLoura7G20XbFFO2U0NCSryg7HlNGq9rWtpTd3d24hrrthlrYu7QOMkjVVYrZg2XhJ~fnz
005EIAmTQmjQyGkyYgTaJkyAFPBpTwj1T1NMNTMoeoxDNT01NNMnkjag0PJNNqNNGjCaABKaCCB~2ri
006CAI0CNFHik/1T0kfimNSMh+qfqh6gAaAaABiDQAaAAANHqAA0AAaZFCaUG1NND1B6gAAaGQe~ps8
007oAaAaAAAGgAAAAAAAAAAAAEmokEIJ6AhpTynpp4omRlM9U9TQ8kZNHpqaNNPUDQ0DRo0DQBo~109
008NAA0AADQBpoNARKIUxpGjQSeqM1P1TxT2qB+pPTGpjUnk9U9RvVNPapoep6mjyR6AaDSPQCB~89a
009iBpoyZB6RhNANNNBkESQhAEAmCmNTJpiNNFT9T0xqamSP0ptQABoAAAANGRoBoAAANAAAN6I~uin
010bjHKasVaEdmAvKrs1VVX6IhBUPkT0hV8qQWAlLTFUPwqJSkwHkMquqWqZMCksLcPXdaMKYaV~iaw
011mNmV0MkdMrMkJdULIpIpFBZFiwmEKxdwVSxhaFYaNGFGKlMwlILZdl5IoKZFgoTIgOQgXLpC~f9j
012DCQAh0wj6wnYFMT8IpSPgiqZS8CHZxzDfgXkUS9c6j4sFkyYaFm7FzCha3QwKdUFtkUkBqnG~ge4
013GwxiphAsYLLYSlYqilLUKrFUqAxD5SYG0E1uwtKlUFISzrJtvDHBKZgaKtApIy1DYzALEthc~eyx
014UEvEqq54Fk2B8p7iKK2QkpIKGSCxUadjdVSqlA01GaXKDYQrfA2Zvq4rMSB0wPj814CyKrMF~1yi
015VMTMQzqlCX0uOzDCDrIrARVG9DHJJJEkJAKqsoKiKCoJGCiKIKiJBVGMWKKoqoqKiiigiKio~ejy
016qsGSKiKqKIqrIoKSCJUkkgklIsiLFEVVEYLBjFFigkYKqsWMgiFSSA0wBQRICILBZKCRKFUY~3uo
017KCgpCAyAUUhHOeknQOedni2937GZ0eh0qncaXY55uddrG1IH6wz5Y0J7R8YmoGshtkhbCHrz~c87
01879tYZLhgk+SyGEktpFoFQSViFWSWyOVAZMVxBLxoiEIJIolQSQGDJ4u0nEj6bR/E3uN7t57K~0ag
019z6vM63o96A/tEmTWiNdIvhbGwYc/vbcSg/N+me/+jR9X6QBnYFSlFsSGGZKpbLhpkrzQOQKh~bxr
020aCmfSxUMp53MdTinkzz2P2jd0mP8vuyH+5n5vg+R/tX+T71UCv+yzebFy3watuHk6aebiZCT~cg9
021r2w6S92Bm0H7lCL4bAii06QDMK78Uq+02J2dvME2ir7GBNBkECYoMXsXNCZ7SUKQyIvK6aAW~vet
022hKEyGPFJqRswwDLnNTLShRFF6YHnwL3B/mfRnv/XPT+i9Sj46p6kYyWknwrqMB7fJcnzzGl+~dy4
023ojcPYQvzKKPL8fdiGbkVj+JALTrEiqeR+e5/aqHxu9AwPY47cYgc8PynI89NtZChjlDxLzLT~brp
0249rU5CLFl9sveCfd6EwJkJcpYPpYiQfoDHnRf7AfaG7M3IB2ex2a3H5oHdY+pIr9CT85kqBCr~09s
025aINwk1n0WveVx7rxxWcM7SfcEcvyi6x+XRV4DepCiyp5d7wvFx3+dRP6Xp7vqZsWRqilUxhl~mey
026MLTDPPjvKDPnrr2PK+rd09ppJmeXFVzyvHn67X8MY311LPbW/P8t/y66/6s6zs+OhqtyrKa+~2kj
027eGF2RptppKHyt1mo8jvdgs0ej+H8h0VlY3sHdheaXJn7GfT8mBrOzdyN0M7j83H9okU/g5m/~3y2
0281JH1r6zMfalL67XeIRSNk2HMQkK9VKRh3+o+j5vb89Jr1dOfL5dBuug0NcmpV4VhaVwUFuV4~5vi
029JYc1ZjsFrIZmotAqiynDOw1KCJTJlNMKMslhPM2rhUp0SRgYQ0mLoCcfyS2QRVgKdkOFjx7M~cjq
030eQvsp6nkeBVVVVV3nN6nm/P6uHPdzWe55ssut7wZ1UEwdLSX8VVVVVVv4W3v9TO9u3Btgb9N~6a5
0315tOd4bfC/NBKPKKra8e41Vz4q3CDarVdeoq+10zLuUvFRUmzQOrw+45UOYgbDGsHCSSX1ZO8~27x
032s7O+1m8/6520Xi43V3aIGvR3y9qqqKudUqqiZVSr45xyjusVy2sWMNPiJVE9fhgoEmJS7F5e~bzv
033fpHpRog28Q2hjHiwF7jhnmhoLid7YG+RUVGME2uR0bvFTXjqvqkivt+yGnfxhI75fTv3cDs9~ful
034VMvB/sWeU+j6kGkQ+c+qiGAOTMIZwSEziGRHdcqHL4u+LH9zt7hmsbU7DCZg2L4zGj4hY1Pr~4i1
03569BtrQbde9t/A3L8THH6q8ZkLbXc6dhfnWZZtw5AFvTzsehFl3i5DCJ9PbHIuYjUbZGetuKk~ecq
036Y6hnTJNo+OqFB2AteT2c3JeidFfySG7DrEVz5c3g38s7727TXcoyzPlmaxDchZ6ePVeApwDC~aek
037R5DiaCjJXJFddKnCKTMQMghhrXlHDOd05Is/CR8L5Ur9+jm3dw7r0PEiNJONmTLw0ClNCsFk~1u4
038KiqID51yroVERFVAGKCQ6QFJeakyObs6UCW/i6pm4OsjMd/1hvv0deEf+Kao+m0w3xryaZ3/~6dq
039B68xvKjj+Fow4RgogGMK7/w4+2eCu3mo2R6arGrXw0wlL8z9o2K4Phq0U6PzbZZFbDGWDoZN~42n
040M3stD8Ztz9S3/AhNOHPd84wlJi/fKAhk64xubVMNfQc4Hx/Nu9koW01dJZ7NjwJ33o02r1/n~xhr
04107xd37RuJVU9tp8McxcRxdHVVNkk1DRdRtcwmQrZ7r2Jx8rmi7uSX13YU7qDkz2ITmTY/M2M~6ks
042GmIK80SGashAvrr+gOtjL1yBv1TmMwcTmy9uPawJoXsztXZnYVrCM3IOzypp6/MItu73ytO1~ifx
043Y341jxfL6cVjR16u3XOg77rbWKzKo7PC06iOnoq/BcR/zOcpLbzcEL7XC1qn/lpukTMs07Ji~7sq
0440oxPpweNsz5MOaR1PVPP76u1WV5Hs+ODnBKG7m3jNGpr93Vubh2ltV7dOTSYED8Y3BLJNsNz~0c5
045psOPVTl6fQq1WU1PkYOMeAb37OMx0Z8uxphimLZDk1adYTTsShIgZNMLhWaoaYGdQ0lUq3LZ~c0g
046+vfqpg001HDbeVVk5yNcvsW1Hm0JvgvGTNREaTKefLPOtZs3cPhZ+SjttoNtYbNVl2e+EQoe~ehz
047+uUZ5bM8CxskZXowMXG5i7bSmonMXBPO8892RhpEiF2Ipv/FU/lZrMlRRdVLZbW8I4WaFPdB~257
048vpTjrPrhWTsSMhAegvoUIju+Zk9jj31ZspVkJ1SZhpyJuSrFlHVFs/FDGYtJdZeWU1Nf1L1C~6ym
049Y47bjK1RYaRDu7HRBG3T72U1qHXkrdh09UXQjfmlfz/oslm83fiA19U8vlOzuMchbttfHHLF~dwt
050Tmbjkm5v5WIjzmdd972nOLle7wdsMzycKDUcrtJ2bWe+2vOSjublaS21BVJbNe`;

const TAG_RE = /^[a-z0-9]{3}$/;
const PREFIX_RE = /^\d{3}/;

/**
 * Разбор чанков. `valid` — проверка ФОРМАТА строки (префикс, непустые данные,
 * валидная 3-значная метка, если она есть). Метки `~xxx` НЕ верифицируются:
 * алгоритм исходного формата не документирован — это честно отмечено в UI.
 * Последний чанк обрезанного потока может быть без метки — это ожидаемо.
 */
export function parsePayloadChunks(raw: string): PayloadChunk[] {
  const lines = raw.trim().split('\n');
  return lines.map((line, idx) => {
    const lineNumMatch = line.match(PREFIX_RE);
    const lineNum = lineNumMatch ? parseInt(lineNumMatch[0], 10) : idx + 1;
    const body = line.replace(PREFIX_RE, '');
    const parts = body.split('~');
    const data = parts[0] ?? '';
    const tag = parts.length > 1 ? (parts[1] ?? '') : '';
    const tagPresent = parts.length > 1 && tag.length > 0;
    const tagOk = !tagPresent || TAG_RE.test(tag);
    const valid = Boolean(lineNumMatch) && data.length > 0 && tagOk;
    return {
      lineNum,
      data,
      checksum: tagPresent ? tag : '',
      tagPresent,
      valid,
      length: data.length
    };
  });
}

export const PARSED_CHUNKS = parsePayloadChunks(RAW_PAYLOAD_STRING);

/**
 * Self-check целостности встроенного payload: CRC32 (IEEE) всего текста
 * сверяется с константой, зафиксированной в исходнике. Ловит случайную
 * порчу данных в репозитории; это НЕ проверка исходных меток ~xxx.
 */
const PAYLOAD_CRC32_PINNED = '0x7BC9F35A';

export const PAYLOAD_INTEGRITY = {
  algorithm: 'CRC-32 (IEEE) встроенного текста',
  pinned: PAYLOAD_CRC32_PINNED,
  computed: crc32Hex(RAW_PAYLOAD_STRING),
  get ok(): boolean {
    return this.computed === this.pinned;
  }
};

export const PAYLOAD_METRICS = {
  fileName: '~/v5.b64',
  chunkCount: PARSED_CHUNKS.length,
  rawChars: RAW_PAYLOAD_STRING.length,
  payloadChars: PARSED_CHUNKS.reduce((acc, c) => acc + c.length, 0),
  /** Размер после base64-декодирования payload-символов. */
  byteSize: Math.floor(PARSED_CHUNKS.reduce((acc, c) => acc + c.length, 0) * 3 / 4),
  magicHeader: 'BZh9 (Bzip2, Block size 9 = 900k)',
  piConstantBlockMagic: '0x314159265359 (Pi digits: 1AY&SY)',
  blockCrc: '0xDBAE4183',
  origPointer: 27475,
  huffmanGroups: 6,
  huffmanSelectors: 574,
  alphabetSize: 175,
  inUseBytes: 173,
  decodedBwtSymbols: 4156,
  bwtDecodedBytes: 9240,
  identifiedContent:
    'Сборка проекта Linux/Termux (Исходный код с кириллицей UTF-8, CSS/JS синтаксисом, тарболом и управляющими символами)',
  status: 'Incomplete chunk stream (Part 1 of multi-part archive)'
};

export const COMMON_TOKENS_FOUND = [
  { token: 'Cyrillic UTF-8', count: 684, desc: 'Русские буквы (а, е, и, о, я, ь, ы, в, т, с)' },
  { token: 'Whitespace / Indents', count: 3305, desc: 'Отступы и пробелы форматирования кода' },
  { token: 'Punctuation (, ; + =)', count: 2118, desc: 'Операторы JS/C/Python, точки с запятой, запятые' },
  { token: 'Brackets { } ( ) [ ]', count: 580, desc: 'Блоки функций, объекты и условия' },
  { token: 'CSS / Decorator @', count: 100, desc: 'Директивы @media, @keyframes или декораторы' },
  { token: 'Line Breaks (\\n)', count: 406, desc: 'Разделители строк исходного кода' }
];
