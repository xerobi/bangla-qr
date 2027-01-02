import { describe, expect, it } from 'vitest'

import {
  BanglaQrError,
  type BuildInput,
  buildPayload,
  categoryName,
  crc16,
  encodeTlv,
  formatIssue,
  inspectPayload,
  parsePayload,
  toBuildInput,
  validatePayload,
  withAmount,
} from '../../src/index.ts'

const input: BuildInput = {
  merchantAccounts: [{ tag: '26', guid: 'com.example.bank', fields: { '01': 'M123' } }],
  merchantCategoryCode: '5411',
  merchantName: 'Rahim Store',
  merchantCity: 'Dhaka',
  additionalData: { storeLabel: 'S1' },
  unreservedTemplates: [{ tag: '80', guid: 'com.example.shop', fields: { '01': 'x' } }],
}

describe('withAmount', () => {
  it('makes a dynamic code and keeps every other field', () => {
    const result = withAmount(buildPayload(input), '99.50', { billNumber: 'B1' })
    expect(parsePayload(result)).toMatchObject({
      pointOfInitiation: 'dynamic',
      amount: '99.50',
      additionalData: { storeLabel: 'S1', billNumber: 'B1' },
      unreservedTemplates: input.unreservedTemplates,
    })
    expect(validatePayload(result)).toMatchObject({ valid: true, warnings: [] })
  })

  it('refuses a bad amount or a damaged code', () => {
    expect(() => withAmount(buildPayload(input), '0')).toThrow(BanglaQrError)
    expect(() => withAmount('garbage', '5')).toThrow(BanglaQrError)
  })
})

describe('inspectPayload and messages', () => {
  it('names tags and sub-tags', () => {
    const nodes = inspectPayload(buildPayload(input))
    const account = nodes.find((node) => node.tag === '26')
    expect(account?.name).toBe('Merchant account')
    expect(account?.children?.[0]?.name).toBe('GUID')
  })

  it('names the field and the fix', () => {
    expect(() => buildPayload({ ...input, merchantName: 'a'.repeat(28) })).toThrow(
      /59 Merchant name.*remove 3/,
    )
    const [first] = validatePayload('000201').errors.filter((error) => error.path === '59')
    expect(first && formatIssue(first)).toContain('merchantName')
  })

  it('names common categories', () => {
    expect(categoryName('5411')).toContain('Grocery')
    expect(categoryName('0000')).toBeUndefined()
  })
})

describe('toBuildInput', () => {
  const full: BuildInput = {
    ...input,
    amount: '10',
    tip: { type: 'fixed', amount: '2' },
    additionalDataExtra: { '50': 'network' },
    localized: { language: 'bn', name: 'রহিম' },
    localizedExtra: { '03': 'x' },
    reservedObjects: [{ tag: '65', value: 'future' }],
  }

  it('rebuilds the identical payload from saved JSON', () => {
    const payload = buildPayload(full)
    const saved = JSON.parse(JSON.stringify(parsePayload(payload)))
    expect(buildPayload(toBuildInput(saved))).toBe(payload)
  })

  it('keeps a code without a point of initiation', () => {
    const body = [
      encodeTlv('00', '01'),
      encodeTlv('02', '4111'),
      encodeTlv('52', '5411'),
      encodeTlv('53', '050'),
      encodeTlv('58', 'BD'),
      encodeTlv('59', 'A'),
      encodeTlv('60', 'B'),
    ].join('')
    const payload = `${body}6304${crc16(`${body}6304`)}`
    expect(buildPayload(toBuildInput(parsePayload(payload)))).toBe(payload)
  })
})
