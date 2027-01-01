import { describe, expect, it } from 'vitest'

import {
  BanglaQrError,
  type BuildInput,
  buildPayload,
  formatIssueBn,
  inspectPayload,
  parsePayload,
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

describe('inspectPayload and Bangla messages', () => {
  it('names tags and sub-tags', () => {
    const nodes = inspectPayload(buildPayload(input))
    const account = nodes.find((node) => node.tag === '26')
    expect(account?.name).toBe('Merchant account')
    expect(account?.children?.[0]?.name).toBe('GUID')
  })

  it('explains in Bangla', () => {
    const [first] = validatePayload('').errors
    expect(first && formatIssueBn(first)).toContain('QR')
  })
})
