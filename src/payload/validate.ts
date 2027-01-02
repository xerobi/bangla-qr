import { describeTag } from '../core/describe.ts'
import { BanglaQrError, type Issue, issue } from '../core/errors.ts'
import { COUNTRY_BD, CURRENCY_BDT } from '../core/fields.ts'
import { decodeTlv } from '../core/tlv.ts'
import type { BanglaQrData } from '../core/types.ts'
import { checkCrc, toData } from './parse.ts'

/** Result of {@link validatePayload}. */
export interface ValidationResult {
  /** `true` when there are no errors. Warnings are allowed. */
  valid: boolean
  /** Problems that make the payload invalid. */
  errors: Issue[]
  /** Unusual but permitted content. */
  warnings: Issue[]
  /** Decoded fields, present when the structure could be read. */
  data?: BanglaQrData
}

/** Constraint on a single value. */
interface Rule {
  name: string
  max: number
  required?: boolean
  pattern?: RegExp
  expected?: string
  /** Allow non-ASCII text such as Bangla. */
  unicode?: boolean
}

const AMOUNT = /^(?=.*[1-9])\d+(\.\d{0,2})?$/
const AMOUNT_HELP = 'a number above zero with at most 2 decimals, such as 150 or 150.50'
const ASCII = /^[\x20-\x7e]*$/

const TOP: Record<string, Rule> = {
  '00': {
    name: 'Payload format indicator',
    max: 2,
    required: true,
    pattern: /^01$/,
    expected: '01',
  },
  '01': { name: 'Point of initiation', max: 2, pattern: /^1[12]$/, expected: '11 or 12' },
  '52': {
    name: 'Merchant category code',
    max: 4,
    required: true,
    pattern: /^\d{4}$/,
    expected: '4 digits',
  },
  '53': { name: 'Currency', max: 3, required: true },
  '54': { name: 'Amount', max: 13, pattern: AMOUNT, expected: AMOUNT_HELP },
  '55': { name: 'Tip indicator', max: 2, pattern: /^0[123]$/, expected: '01, 02 or 03' },
  '56': { name: 'Fixed fee', max: 13, pattern: AMOUNT, expected: AMOUNT_HELP },
  '57': {
    name: 'Fee percentage',
    max: 5,
    pattern: /^(?=.*[1-9])\d{1,2}(\.\d{0,2})?$/,
    expected: '0.01 to 99.99',
  },
  '58': { name: 'Country code', max: 2, required: true },
  '59': { name: 'Merchant name', max: 25, required: true },
  '60': { name: 'Merchant city', max: 15, required: true },
  '61': { name: 'Postal code', max: 10 },
}

const ADDITIONAL: Record<string, Rule> = {
  '01': { name: 'Bill number', max: 25 },
  '02': { name: 'Mobile number', max: 25 },
  '03': { name: 'Store label', max: 25 },
  '04': { name: 'Loyalty number', max: 25 },
  '05': { name: 'Reference label', max: 25 },
  '06': { name: 'Customer label', max: 25 },
  '07': { name: 'Terminal label', max: 25 },
  '08': { name: 'Purpose of transaction', max: 25 },
  '09': {
    name: 'Consumer data request',
    max: 3,
    pattern: /^(?!.*(.).*\1)[AME]+$/,
    expected: 'a combination of A, M and E without repeats',
  },
  '10': { name: 'Merchant tax ID', max: 20 },
  '11': { name: 'Merchant channel', max: 3, pattern: /^.{3}$/, expected: '3 characters' },
}

const LOCALIZED: Record<string, Rule> = {
  '00': {
    name: 'Language preference',
    max: 2,
    required: true,
    pattern: /^[A-Za-z]{2}$/,
    expected: '2 letters',
  },
  '01': { name: 'Localized merchant name', max: 25, required: true, unicode: true },
  '02': { name: 'Localized merchant city', max: 15, unicode: true },
}

/**
 * Shows a valid value for a field, if one is known.
 *
 * @param path - Tag path.
 * @returns A sentence to append, or an empty string.
 */
function exampleFor(path: string): string {
  const example = describeTag(path)?.example
  return example ? ` For example "${example}".` : ''
}

/**
 * Says how to supply a missing field.
 *
 * @param path - Tag path.
 * @returns The hint.
 */
function missingHint(path: string): string {
  const info = describeTag(path)
  if (!info?.property) return `Add tag ${path}.${exampleFor(path)}`
  const flag = info.flag ? ` (CLI: ${info.flag})` : ''
  return `Set \`${info.property}\`${flag} to add tag ${path}.${exampleFor(path)}`
}

/**
 * Applies a rule table to the values of one level of the payload.
 *
 * @param values - Values keyed by tag.
 * @param rules - Rules keyed by tag.
 * @param prefix - Parent path ending in a dot, or empty.
 * @param found - Collects the problems.
 */
function applyRules(
  values: Map<string, string>,
  rules: Record<string, Rule>,
  prefix: string,
  found: Issue[],
): void {
  for (const [tag, rule] of Object.entries(rules)) {
    const path = `${prefix}${tag}`
    const value = values.get(tag)
    if (value === undefined) {
      if (rule.required) {
        found.push(issue('MISSING_FIELD', path, `${rule.name} is missing.`, missingHint(path)))
      }
      continue
    }
    const length = [...value].length
    if (length > rule.max) {
      found.push(
        issue(
          'TOO_LONG',
          path,
          `${rule.name} is ${length} characters.`,
          `Use at most ${rule.max}: remove ${length - rule.max}.`,
        ),
      )
    } else if (rule.pattern && !rule.pattern.test(value)) {
      found.push(
        issue(
          'INVALID_VALUE',
          path,
          `${rule.name} "${value}" is invalid.`,
          `Expected ${rule.expected ?? 'another value'}.${exampleFor(path)}`,
        ),
      )
    }
    if (!(rule.unicode || ASCII.test(value))) {
      found.push(
        issue(
          'INVALID_VALUE',
          path,
          `${rule.name} contains non-ASCII characters.`,
          'Use English letters here; put Bangla text in the localized fields (tag 64).',
        ),
      )
    }
  }
}

/**
 * Checks rules that involve merchant accounts or more than one field.
 *
 * @param values - Top-level values keyed by tag.
 * @param found - Collects the problems.
 */
function checkRelations(values: Map<string, string>, found: Issue[]): void {
  const accounts = [...values].filter(([tag]) => Number(tag) >= 2 && Number(tag) <= 51)
  if (accounts.length === 0) {
    found.push(
      issue(
        'MISSING_FIELD',
        '26',
        'No merchant account.',
        'Set `merchantAccounts` (CLI: --account) with a tag from 02 to 51.',
      ),
    )
  }
  for (const [tag, value] of accounts) {
    if (!ASCII.test(value)) {
      found.push(issue('INVALID_VALUE', tag, 'Merchant account is not ASCII.', 'Use ASCII only.'))
    }
    if (Number(tag) < 26) continue
    const guid = decodeTlv(value, tag).find((object) => object.tag === '00')?.value
    if (!guid) {
      found.push(
        issue(
          'MISSING_FIELD',
          `${tag}.00`,
          'Scheme identifier (GUID) is missing.',
          'Add sub-tag 00.',
        ),
      )
    } else if (guid.length > 32) {
      found.push(issue('TOO_LONG', `${tag}.00`, 'GUID is too long.', 'Use at most 32 characters.'))
    }
  }

  for (const [tag, value] of values) {
    if (Number(tag) < 80) continue
    const guid = decodeTlv(value, tag).find((object) => object.tag === '00')?.value
    if (!guid || guid.length > 32) {
      found.push(
        issue(
          'INVALID_VALUE',
          `${tag}.00`,
          'Template needs a GUID.',
          'Add sub-tag 00, 1 to 32 long.',
        ),
      )
    }
  }

  const currency = values.get('53')
  if (currency !== undefined && currency !== CURRENCY_BDT) {
    found.push(
      issue('NOT_BANGLADESH', '53', `Currency "${currency}" is not taka.`, 'Use 050 (BDT).'),
    )
  }
  const country = values.get('58')
  if (country !== undefined && country !== COUNTRY_BD) {
    found.push(issue('NOT_BANGLADESH', '58', `Country "${country}" is not Bangladesh.`, 'Use BD.'))
  }

  const tip = values.get('55')
  for (const [tag, mode] of [
    ['56', '02'],
    ['57', '03'],
  ] as const) {
    if (tip === mode && !values.has(tag)) {
      found.push(
        issue('MISSING_FIELD', tag, `Tip indicator ${mode} needs tag ${tag}.`, `Add tag ${tag}.`),
      )
    }
    if (tip !== mode && values.has(tag)) {
      found.push(
        issue(
          'INVALID_VALUE',
          tag,
          `Tag ${tag} needs tip indicator ${mode}.`,
          `Remove it or set tag 55 to ${mode}.`,
        ),
      )
    }
  }
}

/**
 * Validates a payload against the EMVCo merchant-presented rules and the
 * Bangladesh currency and country. It never throws.
 *
 * @param payload - Text read from the QR image.
 * @returns Every problem found, with an explanation and a fix.
 */
export function validatePayload(payload: string): ValidationResult {
  const found: Issue[] = []
  let data: BanglaQrData | undefined

  try {
    if (typeof payload !== 'string' || payload.length === 0) {
      throw new BanglaQrError([
        issue('EMPTY_PAYLOAD', '', 'Payload is empty.', 'Pass the text read from the QR code.'),
      ])
    }
    const objects = decodeTlv(payload)
    const values = new Map(objects.map((object) => [object.tag, object.value]))

    const crcProblem = checkCrc(payload, objects)
    if (crcProblem) found.push(crcProblem)
    if (objects[0]?.tag !== '00') {
      found.push(
        issue('WRONG_ORDER', '00', 'Payload does not start with tag 00.', 'Start with 000201.'),
      )
    }

    applyRules(values, TOP, '', found)
    checkRelations(values, found)
    for (const [tag, rules] of [
      ['62', ADDITIONAL],
      ['64', LOCALIZED],
    ] as const) {
      const value = values.get(tag)
      if (value === undefined) continue
      const sub = new Map(decodeTlv(value, tag).map((object) => [object.tag, object.value]))
      applyRules(sub, rules, `${tag}.`, found)
    }
    data = toData(objects)

    const warn = (path: string, message: string, hint: string) =>
      found.push(issue('SUSPICIOUS', path, message, hint, 'warning'))
    if (values.get('01') === '11' && values.has('54')) {
      warn('54', 'Static code has a fixed amount.', 'Use point of initiation 12 for one payment.')
    }
    if (values.get('01') === '12' && !values.has('54')) {
      warn('54', 'Dynamic code has no amount.', 'Add tag 54 if the amount is known.')
    }
    if ([...payload].length > 512) {
      warn('', 'Payload is over 512 characters.', 'Shorten it so that it scans reliably.')
    }
  } catch (error) {
    if (!(error instanceof BanglaQrError)) throw error
    found.push(...error.issues)
  }

  const errors = found.filter((item) => item.severity === 'error')
  const warnings = found.filter((item) => item.severity === 'warning')
  return { valid: errors.length === 0, errors, warnings, data }
}
