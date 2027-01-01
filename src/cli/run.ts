/**
 * Command line interface. Everything the library does is available as a command.
 *
 * @packageDocumentation
 */
import { readFile } from 'node:fs/promises'

import { cancel } from '@clack/prompts'
import { CommanderError } from 'commander'
import pc from 'picocolors'

import { BanglaQrError, formatIssue } from '../core/errors.ts'
import { Cancelled, clean, type Io } from './io.ts'
import { createProgram } from './program.ts'
import { menu } from './prompts.ts'

/**
 * Runs the CLI.
 *
 * @param argv - Arguments after the program name.
 * @param io - Output and interactivity.
 * @returns The exit code.
 */
export async function run(argv: string[], io: Io): Promise<number> {
  let code = 0
  try {
    const manifest = await readFile(new URL('../../package.json', import.meta.url), 'utf8')
    const { version } = JSON.parse(manifest) as { version: string }
    const program = createProgram(io, version, (value) => {
      code = value
    })
    const args = argv.length === 0 && io.interactive ? await menu() : argv
    await program.parseAsync(args, { from: 'user' })
  } catch (error) {
    if (error instanceof CommanderError) return error.exitCode
    if (error instanceof Cancelled) {
      cancel('Cancelled.')
      return 130
    }
    if (error instanceof BanglaQrError) {
      for (const item of error.issues) io.err(pc.red(`error   ${clean(formatIssue(item))}`))
    } else {
      io.err(pc.red(clean(error instanceof Error ? error.message : String(error))))
    }
    return 1
  }
  return code
}
