import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { parseAccount } from '../../src/cli/input.ts'
import { run } from '../../src/cli/run.ts'

/** Runs the CLI without a terminal and collects its output. */
async function cli(...argv: string[]) {
  const out: string[] = []
  const err: string[] = []
  const code = await run(argv, {
    out: (line) => out.push(line),
    err: (line) => err.push(line),
    interactive: false,
  })
  return { code, out: out.join('\n'), err: err.join('\n') }
}

const flags = [
  ['--account', '26:com.example.bank,01=M123'],
  ['--mcc', '5411'],
  ['--name', 'Rahim Store'],
  ['--city', 'Dhaka'],
].flat()

describe('cli', () => {
  it('parses account options', () => {
    expect(parseAccount('02:4111')).toEqual({ tag: '02', value: '4111' })
    expect(parseAccount('26:g,01=a=b')).toEqual({ tag: '26', guid: 'g', fields: { '01': 'a=b' } })
  })

  it('builds, validates and parses', async () => {
    const built = await cli('build', ...flags, '--amount', '150', '--bill-number', 'INV-1')
    expect(built.code).toBe(0)
    expect((await cli('validate', built.out)).code).toBe(0)
    const parsed = await cli('parse', built.out)
    expect(JSON.parse(parsed.out)).toMatchObject({
      amount: '150',
      additionalData: { billNumber: 'INV-1' },
    })
  })

  it('explains an invalid payload and exits with 1', async () => {
    const result = await cli('validate', 'garbage')
    expect(result.code).toBe(1)
    expect(result.err).toContain('Invalid tag and length')
  })

  it('lists missing values when it cannot ask', async () => {
    const result = await cli('build')
    expect(result.code).toBe(1)
    expect(result.err).toContain('merchantName')
  })

  it('computes a CRC and encodes TLV', async () => {
    expect((await cli('crc', '123456789')).out).toBe('29B1')
    expect((await cli('tlv', 'encode', '59', 'Rahim')).out).toBe('5905Rahim')
  })

  it('writes an image and reads it back', async () => {
    const file = join(tmpdir(), `bangla-qr-${process.pid}.png`)
    expect((await cli('build', ...flags, '-o', file)).code).toBe(0)
    expect((await cli('read', file)).code).toBe(0)
    await rm(file)
  })

  it('reports usage errors', async () => {
    expect((await cli('nope')).code).toBe(1)
    expect((await cli('--help')).code).toBe(0)
  })
})
