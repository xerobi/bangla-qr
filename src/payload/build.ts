import { crc16 } from '../core/crc.ts'
import { BanglaQrError, issue } from '../core/errors.ts'
import { ADDITIONAL_DATA_TAGS, COUNTRY_BD, CURRENCY_BDT } from '../core/fields.ts'
import { decodeTlv, encodeTlv } from '../core/tlv.ts'
import type { AdditionalData, BuildInput, MerchantAccount } from '../core/types.ts'
import { validatePayload } from './validate.ts'

/**
 * Throws a builder input error.
 *
 * @param path - Tag path.
 * @param message - What is wrong.
 * @param hint - How to fix it.
 * @throws {@link BanglaQrError} Always.
 */
function fail(path: string, message: string, hint: string): never {
  throw new BanglaQrError([issue('INVALID_VALUE', path, message, hint)])
}

/**
 * Encodes one merchant account entry.
 *
 * @param account - Primitive or template account.
 * @returns The encoded object.
 * @throws {@link BanglaQrError} If the tag does not match the account form.
 */
function encodeAccount(account: MerchantAccount): string {
  const id = Number(account.tag)
  if ('value' in account) {
    if (!(id >= 2 && id <= 25))
      fail(account.tag, 'Tag does not take a plain value.', 'Use 02 to 25.')
    return encodeTlv(account.tag, account.value)
  }
  if (!(id >= 26 && id <= 51)) fail(account.tag, 'Tag is not a template.', 'Use 26 to 51.')
  let body = encodeTlv('00', account.guid, `${account.tag}.00`)
  for (const [tag, value] of Object.entries(account.fields ?? {}).sort()) {
    if (tag === '00') fail(`${account.tag}.00`, 'Sub-tag 00 is the GUID.', 'Set it with `guid`.')
    body += encodeTlv(tag, value, `${account.tag}.${tag}`)
  }
  return encodeTlv(account.tag, body)
}

/**
 * Encodes the additional data template.
 *
 * @param data - Named values.
 * @returns The encoded sub-objects, possibly empty.
 * @throws {@link BanglaQrError} If a name is unknown or a value cannot be encoded.
 */
function encodeAdditional(data: AdditionalData): string {
  for (const name of Object.keys(data)) {
    if (!(name in ADDITIONAL_DATA_TAGS)) {
      fail('62', `Unknown additional data field "${name}".`, 'Check the spelling.')
    }
  }
  return Object.entries(ADDITIONAL_DATA_TAGS)
    .map(([name, tag]) => {
      const value = data[name as keyof AdditionalData]
      return value === undefined ? '' : encodeTlv(tag, value, `62.${tag}`)
    })
    .join('')
}

/**
 * Encodes template sub-tags that have no named property.
 *
 * @param values - Values keyed by sub-tag.
 * @param parent - Template tag.
 * @param reserved - Sub-tags that have their own property.
 * @returns The encoded objects.
 * @throws {@link BanglaQrError} If a sub-tag has its own property.
 */
function encodeExtra(
  values: Record<string, string> | undefined,
  parent: string,
  reserved: string[],
): string {
  return Object.entries(values ?? {})
    .sort()
    .map(([tag, value]) => {
      if (reserved.includes(tag))
        fail(`${parent}.${tag}`, 'Sub-tag has its own property.', 'Use it.')
      return encodeTlv(tag, value, `${parent}.${tag}`)
    })
    .join('')
}

/**
 * Orders encoded objects by tag.
 *
 * @param body - Concatenated objects.
 * @returns The same objects in tag order.
 */
function sortTlv(body: string): string {
  return decodeTlv(body)
    .sort((a, b) => a.tag.localeCompare(b.tag))
    .map((object) => encodeTlv(object.tag, object.value))
    .join('')
}

/**
 * Formats a taka amount or percentage without silently rounding it.
 *
 * @param value - Number or preformatted string.
 * @returns The text to encode; invalid input is left for validation to report.
 */
function decimal(value: string | number): string {
  return typeof value === 'number' ? String(value) : value
}

/**
 * Builds a Bangla QR payload string, ready to be drawn as a QR image
 * (error correction level M is recommended).
 *
 * @param input - Merchant and transaction details.
 * @returns The payload, ending in its CRC.
 * @throws {@link BanglaQrError} If the input would produce an invalid code.
 * @example
 * buildPayload({
 *   merchantAccounts: [{ tag: '26', guid: 'com.example.bank', fields: { '01': 'M123' } }],
 *   merchantCategoryCode: '5411',
 *   merchantName: 'Rahim Store',
 *   merchantCity: 'Dhaka',
 *   amount: 150.5,
 * })
 */
export function buildPayload(input: BuildInput): string {
  const initiation = input.pointOfInitiation ?? (input.amount === undefined ? 'static' : 'dynamic')
  const parts = [encodeTlv('00', '01')]
  if (initiation !== 'omit') parts.push(encodeTlv('01', initiation === 'static' ? '11' : '12'))

  const tags = input.merchantAccounts.map((account) => account.tag)
  const duplicate = tags.find((tag, index) => tags.indexOf(tag) !== index)
  if (duplicate) fail(duplicate, 'Merchant account tag is used twice.', 'Give each its own tag.')
  parts.push(
    ...[...input.merchantAccounts].sort((a, b) => a.tag.localeCompare(b.tag)).map(encodeAccount),
  )

  /**
   * Appends an object unless the value was omitted.
   *
   * @param tag - Two-digit tag.
   * @param value - Value, if any.
   */
  const add = (tag: string, value: string | undefined) => {
    if (value !== undefined) parts.push(encodeTlv(tag, value))
  }

  add('52', input.merchantCategoryCode)
  add('53', CURRENCY_BDT)
  if (input.amount !== undefined) add('54', decimal(input.amount))
  if (input.tip) {
    add('55', { prompt: '01', fixed: '02', percentage: '03' }[input.tip.type])
    if (input.tip.type === 'fixed') add('56', decimal(input.tip.amount))
    if (input.tip.type === 'percentage') add('57', decimal(input.tip.percentage))
  }
  add('58', COUNTRY_BD)
  add('59', input.merchantName)
  add('60', input.merchantCity)
  add('61', input.postalCode)
  if (input.additionalData || input.additionalDataExtra) {
    const named = encodeAdditional(input.additionalData ?? {})
    const extra = encodeExtra(input.additionalDataExtra, '62', Object.values(ADDITIONAL_DATA_TAGS))
    add('62', sortTlv(named + extra) || undefined)
  }
  if (input.localized) {
    const { language, name, city } = input.localized
    let body = encodeTlv('00', language, '64.00') + encodeTlv('01', name, '64.01')
    if (city !== undefined) body += encodeTlv('02', city, '64.02')
    body += encodeExtra(input.localizedExtra, '64', ['00', '01', '02'])
    add('64', body)
  }
  for (const { tag, value } of [...(input.reservedObjects ?? [])].sort((a, b) =>
    a.tag.localeCompare(b.tag),
  )) {
    if (!(Number(tag) >= 65 && Number(tag) <= 79))
      fail(tag, 'Tag is not reserved.', 'Use 65 to 79.')
    add(tag, value)
  }

  for (const template of [...(input.unreservedTemplates ?? [])].sort((a, b) =>
    a.tag.localeCompare(b.tag),
  )) {
    if (!(Number(template.tag) >= 80)) fail(template.tag, 'Tag is not unreserved.', 'Use 80 to 99.')
    let body = encodeTlv('00', template.guid, `${template.tag}.00`)
    for (const [tag, value] of Object.entries(template.fields ?? {}).sort()) {
      if (tag === '00') fail(`${template.tag}.00`, 'Sub-tag 00 is the GUID.', 'Set it with `guid`.')
      body += encodeTlv(tag, value, `${template.tag}.${tag}`)
    }
    add(template.tag, body)
  }

  const unsigned = `${parts.join('')}6304`
  const payload = unsigned + crc16(unsigned)
  const result = validatePayload(payload)
  if (!result.valid) throw new BanglaQrError(result.errors)
  return payload
}
