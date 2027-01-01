#!/usr/bin/env node
/**
 * Executable entry of the `bangla-qr` command.
 *
 * @packageDocumentation
 */
import { run } from './run.ts'

process.exitCode = await run(process.argv.slice(2), {
  out: (line) => console.log(line),
  err: (line) => console.error(line),
  interactive: Boolean(process.stdin.isTTY && process.stdout.isTTY),
})
