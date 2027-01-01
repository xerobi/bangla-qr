import { describe, expect, it } from 'vitest'

import { readImage, toPng, toSvg } from '../../src/image/index.ts'
import { BanglaQrError, type BuildInput, buildPayload } from '../../src/index.ts'

const input: BuildInput = {
  merchantAccounts: [{ tag: '26', guid: 'com.example.bank', fields: { '01': 'M123' } }],
  merchantCategoryCode: '5411',
  merchantName: 'Rahim Store',
  merchantCity: 'Dhaka',
}

describe('images', () => {
  it('draws SVG and PNG', () => {
    expect(toSvg(input)).toContain('<svg')
    expect([...toPng(input).slice(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47])
  })

  it('refuses to draw an invalid payload', () => {
    expect(() => toSvg('garbage')).toThrow(BanglaQrError)
  })

  it('reads back the PNG it draws', async () => {
    const result = await readImage(toPng(input))
    expect(result.valid).toBe(true)
    expect(result.data).toMatchObject({ merchantName: 'Rahim Store' })
  })

  it('validates decoded text', async () => {
    const payload = buildPayload(input)
    const result = await readImage('image', () => ({ text: payload }))
    expect(result.valid).toBe(true)
  })

  it('reports an image without a code', async () => {
    const result = await readImage('image', () => null)
    expect(result.errors).toMatchObject([{ code: 'NO_QR_CODE' }])
  })
})
