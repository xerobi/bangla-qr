import { crc16 } from '../core/crc.ts'
import { BanglaQrError, type Issue, issue } from '../core/errors.ts'
import { ADDITIONAL_DATA_TAGS } from '../core/fields.ts'
import { decodeTlv } from '../core/tlv.ts'
import type {
  AdditionalData,
  BanglaQrData,
  MerchantAccount,
  Tip,
  TlvObject,
  UnreservedTemplate,
} from '../core/types.ts'

/** Options for {@link parsePayload}. */
export interface ParseOptions {
  /** Reject payloads whose CRC is missing or wrong. Defaults to `true`. */
  verifyChecksum?: boolean
}

/**
 * Compares tag 63 with the CRC computed over the rest of the payload.
 *
 * @param payload - Full payload.
 * @param objects - Its decoded top-level objects.
 * @returns A problem, or `undefined` if the checksum is correct and last.
 */
export function checkCrc(payload: string, objects: TlvObject[]): Issue | undefined {
  const last = objects.at(-1)
  if (last?.tag !== '63') {
    const present = objects.some((object) => object.tag === '63')
    return issue(
      present ? 'WRONG_ORDER' : 'MISSING_FIELD',
      '63',
      present ? 'CRC is not the last object.' : 'CRC is missing.',
      'End the payload with tag 63, length 04.',
    )
  }
  const expected = crc16(payload.slice(0, -last.value.length))
  if (last.value.toUpperCase() === expected) return undefined
  return issue(
    'CRC_MISMATCH',
    '63',
    `CRC is "${last.value}" but should be "${expected}".`,
    'The code was altered, mistyped or damaged. Do not pay with it; generate it again.',
  )
}

/**
 * Converts decoded top-level objects into named fields.
 *
 * @param objects - Top-level objects.
 * @returns The named fields.
 * @throws {@link BanglaQrError} If a template is malformed.
 */
export function toData(objects: TlvObject[]): BanglaQrData {
  const values = new Map(objects.map((object) => [object.tag, object.value]))
  const template = (tag: string, value: string) =>
    new Map(decodeTlv(value, tag).map((object) => [object.tag, object.value]))

  const merchantAccounts: MerchantAccount[] = []
  for (const { tag, value } of objects) {
    const id = Number(tag)
    if (id >= 2 && id <= 25) merchantAccounts.push({ tag, value })
    if (id >= 26 && id <= 51) {
      const { '00': guid = '', ...fields } = Object.fromEntries(template(tag, value))
      merchantAccounts.push({ tag, guid, fields })
    }
  }

  const unreservedTemplates: UnreservedTemplate[] = objects
    .filter(({ tag }) => Number(tag) >= 80)
    .map(({ tag, value }) => {
      const { '00': guid = '', ...fields } = Object.fromEntries(template(tag, value))
      return { tag, guid, fields }
    })

  const data: BanglaQrData = {
    unreservedTemplates,
    reservedObjects: objects.filter(({ tag }) => Number(tag) >= 65 && Number(tag) <= 79),
    payloadFormatIndicator: values.get('00'),
    merchantAccounts,
    merchantCategoryCode: values.get('52'),
    currency: values.get('53'),
    amount: values.get('54'),
    countryCode: values.get('58'),
    merchantName: values.get('59'),
    merchantCity: values.get('60'),
    postalCode: values.get('61'),
    crc: values.get('63'),
    objects,
  }

  const initiation = values.get('01')
  if (initiation === '11') data.pointOfInitiation = 'static'
  if (initiation === '12') data.pointOfInitiation = 'dynamic'

  const tips: Record<string, Tip> = {
    '01': { type: 'prompt' },
    '02': { type: 'fixed', amount: values.get('56') ?? '' },
    '03': { type: 'percentage', percentage: values.get('57') ?? '' },
  }
  data.tip = tips[values.get('55') ?? '']

  const additional = values.get('62')
  if (additional !== undefined) {
    const sub = template('62', additional)
    const result: AdditionalData = {}
    for (const [name, tag] of Object.entries(ADDITIONAL_DATA_TAGS)) {
      const value = sub.get(tag)
      if (value !== undefined) result[name as keyof AdditionalData] = value
    }
    data.additionalData = result
    const named = new Set(Object.values(ADDITIONAL_DATA_TAGS))
    const extra = [...sub].filter(([tag]) => !named.has(tag))
    if (extra.length > 0) data.additionalDataExtra = Object.fromEntries(extra)
  }

  const localized = values.get('64')
  if (localized !== undefined) {
    const sub = template('64', localized)
    data.localized = {
      language: sub.get('00') ?? '',
      name: sub.get('01') ?? '',
      city: sub.get('02'),
    }
    const extra = [...sub].filter(([tag]) => !['00', '01', '02'].includes(tag))
    if (extra.length > 0) data.localizedExtra = Object.fromEntries(extra)
  }
  return data
}

/**
 * Decodes a scanned payload. This checks structure and checksum only; use
 * {@link validatePayload} to check the field rules.
 *
 * @param payload - Text read from the QR image.
 * @param options - Parsing options.
 * @returns The decoded fields.
 * @throws {@link BanglaQrError} If the TLV structure or checksum is invalid.
 */
export function parsePayload(payload: string, options: ParseOptions = {}): BanglaQrData {
  if (typeof payload !== 'string' || payload.length === 0) {
    throw new BanglaQrError([
      issue('EMPTY_PAYLOAD', '', 'Payload is empty.', 'Pass the text read from the QR code.'),
    ])
  }
  const objects = decodeTlv(payload)
  if (options.verifyChecksum !== false) {
    const problem = checkCrc(payload, objects)
    if (problem) throw new BanglaQrError([problem])
  }
  return toData(objects)
}
