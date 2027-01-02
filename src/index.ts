/**
 * Build, parse and validate Bangla QR merchant payment codes.
 *
 * @packageDocumentation
 */

export { crc16 } from './core/crc.ts'
export { BanglaQrError, formatIssue, type Issue, type IssueCode } from './core/errors.ts'
export { ADDITIONAL_DATA_TAGS, COUNTRY_BD, CURRENCY_BDT } from './core/fields.ts'
export { categoryName } from './core/mcc.ts'
export { decodeTlv, encodeTlv } from './core/tlv.ts'
export type * from './core/types.ts'
export { type PaymentReference, withAmount } from './payload/amount.ts'
export { buildPayload } from './payload/build.ts'
export { toBuildInput } from './payload/convert.ts'
export { type InspectNode, inspectPayload } from './payload/inspect.ts'
export { type ParseOptions, parsePayload } from './payload/parse.ts'
export { type ValidationResult, validatePayload } from './payload/validate.ts'
