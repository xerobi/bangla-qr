/** Terminal input and output shared by the commands. @packageDocumentation */
/** Where the CLI writes, and whether it may ask questions. */
export interface Io {
  /** Writes one line of normal output. */
  out: (line: string) => void
  /** Writes one line of error output. */
  err: (line: string) => void
  /** `true` when a person is at the terminal. */
  interactive: boolean
}

/** Raised when the person cancels a prompt. */
export class Cancelled extends Error {}

/**
 * Removes control characters so that scanned text cannot drive the terminal.
 *
 * @param value - Untrusted text.
 * @returns Safe text.
 */
export function clean(value: string): string {
  return value.replace(/\p{Cc}/gu, '?')
}
