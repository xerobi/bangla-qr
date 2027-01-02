import { describeTag } from './describe.ts'

/** Stable, machine-readable identifier of a problem. */
export type IssueCode =
  | 'EMPTY_PAYLOAD'
  | 'MALFORMED_TLV'
  | 'DUPLICATE_TAG'
  | 'MISSING_FIELD'
  | 'INVALID_VALUE'
  | 'TOO_LONG'
  | 'CRC_MISMATCH'
  | 'WRONG_ORDER'
  | 'NOT_BANGLADESH'
  | 'SUSPICIOUS'
  | 'NO_QR_CODE'

/** A single problem found in a payload or builder input. */
export interface Issue {
  /** Machine-readable code. */
  code: IssueCode
  /** `error` makes the payload invalid; `warning` does not. */
  severity: 'error' | 'warning'
  /** Tag path such as `"59"` or `"62.01"`; empty for the whole payload. */
  path: string
  /** Name of the field at `path`, such as `Merchant name`. */
  field?: string
  /** What is wrong. */
  message: string
  /** How to fix it. */
  hint: string
}

/** Thrown by {@link buildPayload} and {@link parsePayload}. */
export class BanglaQrError extends Error {
  /** Every problem that caused the failure. */
  readonly issues: Issue[]

  /**
   * @param issues - Problems to report; their messages form the error message.
   */
  constructor(issues: Issue[]) {
    super(issues.map(formatIssue).join('\n'))
    this.name = 'BanglaQrError'
    this.issues = issues
  }
}

/**
 * Creates an issue.
 *
 * @param code - Machine-readable code.
 * @param path - Tag path.
 * @param message - What is wrong.
 * @param hint - How to fix it.
 * @param severity - Defaults to `error`.
 * @returns The issue.
 */
export function issue(
  code: IssueCode,
  path: string,
  message: string,
  hint: string,
  severity: Issue['severity'] = 'error',
): Issue {
  return { code, severity, path, field: describeTag(path)?.label, message, hint }
}

/**
 * Turns an issue into one readable line.
 *
 * @param item - The issue to format.
 * @returns For example `[59 Merchant name] Merchant name is missing. ...`
 */
export function formatIssue(item: Issue): string {
  const where = [item.path, item.field].filter(Boolean).join(' ')
  return `${item.path ? `[${where}] ` : ''}${item.message} ${item.hint}`
}
