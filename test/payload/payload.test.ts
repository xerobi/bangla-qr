import { describe, expect, it } from 'vitest'

import {
  BanglaQrError,
  type BuildInput,
  buildPayload,
  crc16,
  decodeTlv,
  encodeTlv,
  parsePayload,
  validatePayload,
} from '../../src/index.ts'

const base: BuildInput = {
  merchantAccounts: [{ tag: '26', guid: 'com.example.bank', fields: { '01': 'M123' } }],
  merchantCategoryCode: '5411',
  merchantName: 'Rahim Store',
  merchantCity: 'Dhaka',
}

/** Replaces the CRC so that only the intended defect remains. */
const sign = (body: string) => `${body}6304${crc16(`${body}6304`)}`
const codes = (payload: string) => validatePayload(payload).errors.map((e) => `${e.code}:${e.path}`)

describe('crc16', () => {
  it('matches the CCITT-FALSE check value', () => {
    expect(crc16('123456789')).toBe('29B1')
  })
})

describe('tlv', () => {
  it('counts characters, not bytes', () => {
    expect(encodeTlv('01', 'ঢাকা')).toBe('0104ঢাকা')
    expect(decodeTlv('0104ঢাকা')).toEqual([{ tag: '01', value: 'ঢাকা' }])
  })

  it.each(['00', '0005ab', '0000', 'xx02ab', '000101000101'])('rejects %s', (input) => {
    expect(() => decodeTlv(input)).toThrow(BanglaQrError)
  })

  it('rejects values over 99 characters', () => {
    expect(() => encodeTlv('59', 'a'.repeat(100))).toThrow(BanglaQrError)
  })
})

describe('buildPayload and parsePayload', () => {
  it('round-trips a static code', () => {
    const data = parsePayload(buildPayload(base))
    expect(data).toMatchObject({
      pointOfInitiation: 'static',
      currency: '050',
      countryCode: 'BD',
      merchantName: 'Rahim Store',
      merchantAccounts: base.merchantAccounts,
    })
    expect(data.amount).toBeUndefined()
  })

  it('round-trips every optional field', () => {
    const extra: Partial<BuildInput> = {
      amount: '150.50',
      postalCode: '1205',
      tip: { type: 'percentage', percentage: '5' },
      additionalData: { billNumber: 'INV-1', referenceLabel: 'R1' },
      localized: { language: 'bn', name: 'রহিম স্টোর', city: 'ঢাকা' },
    }
    const payload = buildPayload({ ...base, ...extra })
    expect(validatePayload(payload)).toMatchObject({ valid: true, warnings: [] })
    expect(parsePayload(payload)).toMatchObject({ ...extra, pointOfInitiation: 'dynamic' })
  })

  it.each([0, -1, 1.005, Number.NaN])('rejects amount %s', (amount) => {
    expect(() => buildPayload({ ...base, amount })).toThrow(/Amount/)
  })

  it.each([
    { merchantAccounts: [] },
    { merchantAccounts: [{ tag: '52', guid: 'x' }] },
    { merchantAccounts: [...base.merchantAccounts, ...base.merchantAccounts] },
    { merchantName: 'a'.repeat(26) },
    { merchantName: 'রহিম' },
    { merchantCategoryCode: '54' },
  ] satisfies Partial<BuildInput>[])('rejects %o', (override) => {
    expect(() => buildPayload({ ...base, ...override })).toThrow(BanglaQrError)
  })
})

describe('validatePayload', () => {
  const good = buildPayload(base)
  const body = good.slice(0, -8)

  it('detects tampering', () => {
    const tampered = good.replace('Rahim', 'Karim')
    expect(codes(tampered)).toEqual(['CRC_MISMATCH:63'])
    expect(() => parsePayload(tampered)).toThrow(/CRC/)
    expect(parsePayload(tampered, { verifyChecksum: false }).merchantName).toBe('Karim Store')
  })

  it('reports a foreign currency and country', () => {
    const foreign = sign(body.replace('5303050', '5303840').replace('5802BD', '5802IN'))
    expect(codes(foreign)).toEqual(['NOT_BANGLADESH:53', 'NOT_BANGLADESH:58'])
  })

  it('reports a missing fixed fee', () => {
    expect(codes(sign(`${body}550202`))).toEqual(['MISSING_FIELD:56'])
  })

  it('warns about a dynamic code without an amount', () => {
    const result = validatePayload(buildPayload({ ...base, pointOfInitiation: 'dynamic' }))
    expect(result.valid).toBe(true)
    expect(result.warnings.map((w) => w.path)).toEqual(['54'])
  })

  it('never throws', () => {
    expect(codes('')).toEqual(['EMPTY_PAYLOAD:'])
    expect(codes('garbage')).toEqual(['MALFORMED_TLV:'])
  })
})
