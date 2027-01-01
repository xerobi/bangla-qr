import { crc16 } from '../core/crc.ts'
import { BanglaQrError } from '../core/errors.ts'
import { ADDITIONAL_DATA_TAGS } from '../core/fields.ts'
import { decodeTlv, encodeTlv } from '../core/tlv.ts'
import { validatePayload } from './validate.ts'

/** References that can be attached to one payment. */
export interface PaymentReference {
  /** Bill number (tag 62.01). */
  billNumber?: string
  /** Reference label (tag 62.05). */
  referenceLabel?: string
}

/**
 * Turns an existing code, such as a printed static one, into a dynamic code for one
 * payment. Every other field is kept, including ones this library does not name.
 *
 * @param payload - A valid payload.
 * @param amount - Amount in taka.
 * @param reference - Optional bill number and reference label.
 * @returns The new payload.
 * @throws {@link BanglaQrError} If the original or the result is invalid.
 */
export function withAmount(
  payload: string,
  amount: string | number,
  reference: PaymentReference = {},
): string {
  const original = validatePayload(payload)
  if (!original.valid) throw new BanglaQrError(original.errors)

  const objects = decodeTlv(payload).filter((object) => object.tag !== '63')

  /**
   * Replaces an object, or inserts it before the first higher tag.
   *
   * @param tag - Two-digit tag.
   * @param value - New value.
   */
  const set = (tag: string, value: string) => {
    const index = objects.findIndex((object) => object.tag >= tag)
    if (index === -1) objects.push({ tag, value })
    else objects.splice(index, objects[index]?.tag === tag ? 1 : 0, { tag, value })
  }

  set('01', '12')
  set('54', String(amount))

  const extra = Object.entries(reference).filter(([, value]) => value !== undefined)
  if (extra.length > 0) {
    const current = objects.find((object) => object.tag === '62')?.value
    const sub = new Map(
      current ? decodeTlv(current, '62').map((object) => [object.tag, object.value]) : [],
    )
    for (const [name, value] of extra) {
      sub.set(ADDITIONAL_DATA_TAGS[name as keyof PaymentReference], value as string)
    }
    set(
      '62',
      [...sub]
        .sort()
        .map(([tag, value]) => encodeTlv(tag, value, `62.${tag}`))
        .join(''),
    )
  }

  const unsigned = `${objects.map((o) => encodeTlv(o.tag, o.value)).join('')}6304`
  const result = unsigned + crc16(unsigned)
  const checked = validatePayload(result)
  if (!checked.valid) throw new BanglaQrError(checked.errors)
  return result
}
