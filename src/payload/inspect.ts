import { ADDITIONAL_DATA_TAGS } from '../core/fields.ts'
import { categoryName } from '../core/mcc.ts'
import { decodeTlv } from '../core/tlv.ts'

/** One object of a payload with its meaning. */
export interface InspectNode {
  /** Two-digit tag. */
  tag: string
  /** What the tag means. */
  name: string
  /** Character count. */
  length: number
  /** Raw value. */
  value: string
  /** What the value stands for, when known. */
  meaning?: string
  /** Contents of a template. */
  children?: InspectNode[]
}

const NAMES: Record<string, string> = {
  '00': 'Payload format indicator',
  '01': 'Point of initiation',
  '52': 'Merchant category code',
  '53': 'Currency',
  '54': 'Amount',
  '55': 'Tip indicator',
  '56': 'Fixed fee',
  '57': 'Fee percentage',
  '58': 'Country code',
  '59': 'Merchant name',
  '60': 'Merchant city',
  '61': 'Postal code',
  '62': 'Additional data',
  '63': 'CRC',
  '64': 'Alternate language',
}

/**
 * Names a top-level tag.
 *
 * @param tag - Two-digit tag.
 * @returns Its meaning.
 */
function nameOf(tag: string): string {
  const id = Number(tag)
  if (id >= 2 && id <= 51) return 'Merchant account'
  if (id >= 80) return 'Unreserved template'
  return NAMES[tag] ?? 'Reserved'
}

/**
 * Names a tag inside a template.
 *
 * @param parent - Template tag.
 * @param tag - Sub-tag.
 * @returns Its meaning.
 */
function subName(parent: string, tag: string): string {
  if (parent === '62') {
    const match = Object.entries(ADDITIONAL_DATA_TAGS).find(([, value]) => value === tag)
    return match?.[0] ?? 'Payment system specific'
  }
  if (parent === '64') {
    return { '00': 'Language', '01': 'Merchant name', '02': 'Merchant city' }[tag] ?? 'Reserved'
  }
  return tag === '00' ? 'GUID' : 'Scheme field'
}

/**
 * Explains a coded value.
 *
 * @param tag - Top-level tag.
 * @param value - Its value.
 * @returns The meaning, if known.
 */
function meaningOf(tag: string, value: string): string | undefined {
  if (tag === '52') return categoryName(value)
  if (tag === '01') return { '11': 'Static', '12': 'Dynamic' }[value]
  if (tag === '53') return value === '050' ? 'Bangladeshi taka' : undefined
  if (tag === '58') return value === 'BD' ? 'Bangladesh' : undefined
  return undefined
}

/**
 * Explains a payload object by object. It does not check the checksum or field rules,
 * so it also works on codes that fail validation.
 *
 * @param payload - Text read from the QR image.
 * @returns The object tree.
 * @throws {@link BanglaQrError} If the TLV structure is broken.
 */
export function inspectPayload(payload: string): InspectNode[] {
  return decodeTlv(payload).map(({ tag, value }) => {
    const id = Number(tag)
    const node: InspectNode = { tag, name: nameOf(tag), length: [...value].length, value }
    const meaning = meaningOf(tag, value)
    if (meaning) node.meaning = meaning
    if ((id >= 26 && id <= 51) || id === 62 || id === 64 || id >= 80) {
      node.children = decodeTlv(value, tag).map((child) => ({
        tag: child.tag,
        name: subName(tag, child.tag),
        length: [...child.value].length,
        value: child.value,
      }))
    }
    return node
  })
}
