/**
 * Encodes one Unicode code point as UTF-8 without relying on platform APIs.
 *
 * @param point - Code point.
 * @returns The UTF-8 bytes.
 */
function utf8Bytes(point: number): number[] {
  if (point < 0x80) return [point]
  if (point < 0x800) return [0xc0 | (point >> 6), 0x80 | (point & 0x3f)]
  if (point < 0x10000) {
    return [0xe0 | (point >> 12), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f)]
  }
  return [
    0xf0 | (point >> 18),
    0x80 | ((point >> 12) & 0x3f),
    0x80 | ((point >> 6) & 0x3f),
    0x80 | (point & 0x3f),
  ]
}

/**
 * CRC-16/CCITT-FALSE (polynomial `0x1021`, initial value `0xFFFF`) as used by EMVCo tag 63.
 *
 * @param data - Text to checksum, read as UTF-8.
 * @returns Four uppercase hexadecimal characters.
 * @example
 * crc16('123456789') // '29B1'
 */
export function crc16(data: string): string {
  let crc = 0xffff
  for (const char of data) {
    for (const byte of utf8Bytes(char.codePointAt(0) as number)) {
      crc ^= byte << 8
      for (let bit = 0; bit < 8; bit++) {
        crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}
