import { readFile } from 'node:fs/promises'

import { BanglaQrError, issue } from '../core/errors.ts'
import { ADDITIONAL_DATA_TAGS } from '../core/fields.ts'
import type {
  AdditionalData,
  BanglaQrData,
  BuildInput,
  MerchantAccount,
  Tip,
} from '../core/types.ts'
import type { DotStyle } from '../image/index.ts'
import { toBuildInput } from '../payload/convert.ts'

/** Options shared by commands that can write an image. */
export interface ImageFlags {
  out?: string
  moduleSize?: number
  fg?: string
  bg?: string
  border?: number
  ecc?: 'L' | 'M' | 'Q' | 'H'
  terminal?: boolean
  dotStyle?: DotStyle
  cornerStyle?: DotStyle
  cornerDotStyle?: DotStyle
  cornerColor?: string
  cornerDotColor?: string
  logo?: string
  logoSize?: number
}

/** Options of the `build` command. */
export type BuildFlags = ImageFlags &
  Partial<Record<keyof AdditionalData, string>> & {
    input?: string
    account?: string[]
    mcc?: string
    name?: string
    city?: string
    postal?: string
    amount?: string
    initiation?: 'static' | 'dynamic'
    tip?: string
    lang?: string
    localName?: string
    localCity?: string
    interactive?: boolean
  }

/**
 * Parses `tag:value` (tags 02 to 25) or `tag:guid,01=value` (tags 26 to 51).
 *
 * @param spec - Text of one `--account` option.
 * @returns The merchant account.
 * @throws {@link BanglaQrError} If the text has the wrong shape.
 */
export function parseAccount(spec: string): MerchantAccount {
  const bad = () =>
    new BanglaQrError([
      issue(
        'INVALID_VALUE',
        'account',
        `Bad account "${spec}".`,
        'Use tag:value or tag:guid,01=x.',
      ),
    ])
  const colon = spec.indexOf(':')
  if (colon < 1) throw bad()
  const tag = spec.slice(0, colon)
  const rest = spec.slice(colon + 1)
  if (Number(tag) < 26) return { tag, value: rest }
  const [guid = '', ...pairs] = rest.split(',')
  const fields: Record<string, string> = {}
  for (const pair of pairs) {
    const equals = pair.indexOf('=')
    if (equals < 1) throw bad()
    fields[pair.slice(0, equals)] = pair.slice(equals + 1)
  }
  return { tag, guid, fields }
}

/**
 * Parses `prompt`, `fixed:<amount>` or `percent:<number>`.
 *
 * @param spec - Text of the `--tip` option.
 * @returns The tip setting.
 * @throws {@link BanglaQrError} If the text is none of those.
 */
function parseTip(spec: string): Tip {
  const [kind, value] = spec.split(':')
  if (spec === 'prompt') return { type: 'prompt' }
  if (kind === 'fixed' && value) return { type: 'fixed', amount: value }
  if (kind === 'percent' && value) return { type: 'percentage', percentage: value }
  throw new BanglaQrError([
    issue('INVALID_VALUE', '55', `Bad tip "${spec}".`, 'Use prompt, fixed:10 or percent:5.'),
  ])
}

/**
 * Accepts both builder input and the output of `parse`.
 *
 * @param json - Parsed file contents.
 * @returns Builder input.
 */
export function fromJson(json: unknown): Partial<BuildInput> {
  const data = json as BanglaQrData
  return Array.isArray(data.objects) ? toBuildInput(data) : (json as Partial<BuildInput>)
}

/**
 * Merges the JSON file, if any, with the flags. Flags win.
 *
 * @param flags - Parsed options.
 * @returns Builder input, possibly incomplete.
 */
export async function toInput(flags: BuildFlags): Promise<Partial<BuildInput>> {
  const input: Partial<BuildInput> = flags.input
    ? fromJson(JSON.parse(await readFile(flags.input, 'utf8')))
    : {}
  // A new amount on a parsed code makes it dynamic.
  if (flags.amount !== undefined && !flags.initiation) delete input.pointOfInitiation
  if (flags.account) input.merchantAccounts = flags.account.map(parseAccount)
  if (flags.mcc !== undefined) input.merchantCategoryCode = flags.mcc
  if (flags.name !== undefined) input.merchantName = flags.name
  if (flags.city !== undefined) input.merchantCity = flags.city
  if (flags.postal !== undefined) input.postalCode = flags.postal
  if (flags.amount !== undefined) input.amount = flags.amount
  if (flags.initiation) input.pointOfInitiation = flags.initiation
  if (flags.tip) input.tip = parseTip(flags.tip)
  for (const key of Object.keys(ADDITIONAL_DATA_TAGS) as (keyof AdditionalData)[]) {
    const value = flags[key]
    if (value !== undefined) input.additionalData = { ...input.additionalData, [key]: value }
  }
  if (flags.lang || flags.localName || flags.localCity) {
    input.localized = {
      language: flags.lang ?? input.localized?.language ?? 'bn',
      name: flags.localName ?? input.localized?.name ?? '',
      city: flags.localCity ?? input.localized?.city,
    }
  }
  return input
}
