import { readFile } from 'node:fs/promises'

import { Command, Option } from 'commander'
import pc from 'picocolors'

import { crc16 } from '../core/crc.ts'
import { BanglaQrError, formatIssue, issue } from '../core/errors.ts'
import { ADDITIONAL_DATA_TAGS } from '../core/fields.ts'
import { decodeTlv, encodeTlv } from '../core/tlv.ts'
import type { BuildInput } from '../core/types.ts'
import { type PaymentReference, withAmount } from '../payload/amount.ts'
import { buildPayload } from '../payload/build.ts'
import { inspectPayload } from '../payload/inspect.ts'
import { parsePayload } from '../payload/parse.ts'
import { type ValidationResult, validatePayload } from '../payload/validate.ts'
import { type BatchFlags, runBatch } from './batch.ts'
import { fromStdin, imageBytes, terminalQr, writeImage } from './files.ts'
import { type BuildFlags, type ImageFlags, toInput } from './input.ts'
import { clean, type Io } from './io.ts'
import { complete } from './prompts.ts'

/**
 * Prints a validation result.
 *
 * @param result - Result to show.
 * @param json - Print JSON instead of text.
 * @param io - Output.
 * @returns The exit code: 0 when valid, otherwise 1.
 */
function report(result: ValidationResult, json: boolean | undefined, io: Io): number {
  if (json) {
    io.out(JSON.stringify(result, null, 2))
  } else {
    for (const item of result.errors) io.err(pc.red(`error   ${clean(formatIssue(item))}`))
    for (const item of result.warnings) io.err(pc.yellow(`warning ${clean(formatIssue(item))}`))
    if (result.valid) io.out(pc.green('Valid Bangla QR payload.'))
  }
  return result.valid ? 0 : 1
}

const SHAPES = ['square', 'dots', 'rounded', 'classy', 'classy-rounded', 'extra-rounded']

/**
 * Adds the image appearance options to a command.
 *
 * @param command - Command to extend.
 * @returns The same command.
 */
function withImageOptions(command: Command): Command {
  for (const name of ['dot-style', 'corner-style', 'corner-dot-style']) {
    command.addOption(new Option(`--${name} <shape>`, name.replaceAll('-', ' ')).choices(SHAPES))
  }
  return command
    .option('--corner-color <hex>', 'corner ring colour')
    .option('--corner-dot-color <hex>', 'corner centre colour')
    .option('--logo <file>', 'PNG logo for the middle')
    .option('--logo-size <fraction>', 'logo width, default 0.2', Number)
    .option('--module-size <pixels>', 'pixels per module', Number)
    .option('--fg <hex>', 'foreground colour')
    .option('--bg <hex>', 'background colour')
    .option('--border <modules>', 'quiet zone width', Number)
    .addOption(new Option('--ecc <level>', 'error correction').choices(['L', 'M', 'Q', 'H']))
    .option('-t, --terminal', 'show the QR in the terminal')
}

/**
 * Builds the command tree.
 *
 * @param io - Output and interactivity.
 * @param version - Package version.
 * @param setCode - Records a non-zero exit code.
 * @returns The program.
 */
export function createProgram(io: Io, version: string, setCode: (code: number) => void): Command {
  const program = new Command('bangla-qr')
    .description('Build, parse and validate Bangla QR merchant payment codes.')
    .version(version)
    .exitOverride()
    .configureOutput({
      writeOut: (line) => io.out(line.trimEnd()),
      writeErr: (line) => io.err(line.trimEnd()),
    })

  const build = withImageOptions(
    program
      .command('build')
      .description('Create a payload, and optionally an image')
      .option('--input <file>', 'JSON file with builder input')
      .option(
        '-a, --account <spec>',
        'tag:value or tag:guid,01=x (repeatable)',
        (value: string, all: string[] = []) => [...all, value],
      )
      .option('--mcc <code>', 'merchant category code')
      .option('--name <name>', 'merchant name')
      .option('--city <city>', 'merchant city')
      .option('--postal <code>', 'postal code')
      .option('--amount <taka>', 'amount in taka')
      .addOption(new Option('--initiation <type>', 'code type').choices(['static', 'dynamic']))
      .option('--tip <spec>', 'prompt, fixed:<amount> or percent:<number>')
      .option('--lang <code>', 'alternate language, default bn')
      .option('--local-name <name>', 'merchant name in that language')
      .option('--local-city <city>', 'merchant city in that language')
      .option('-o, --out <file>', 'also write a .svg or .png image')
      .option('-i, --interactive', 'ask for missing values'),
  )
  for (const key of Object.keys(ADDITIONAL_DATA_TAGS)) {
    const flag = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
    build.option(`--${flag} <text>`, `additional data: ${flag.replaceAll('-', ' ')}`)
  }
  build.action(async (flags: BuildFlags) => {
    let input = await toInput(flags)
    const missing = (
      ['merchantAccounts', 'merchantCategoryCode', 'merchantName', 'merchantCity'] as const
    ).filter((key) => input[key] === undefined)
    if (flags.interactive || (missing.length > 0 && io.interactive)) {
      input = await complete(input)
    } else if (missing.length > 0) {
      throw new BanglaQrError([
        issue('MISSING_FIELD', '', `Missing ${missing.join(', ')}.`, 'See `bangla-qr build -h`.'),
      ])
    }
    const payload = buildPayload(input as BuildInput)
    if (flags.out) await writeImage(payload, { ...flags, out: flags.out })
    io.out(payload)
    if (flags.terminal) io.out(await terminalQr(payload))
  })

  program
    .command('parse [payload]')
    .description('Decode a payload to JSON (reads stdin when omitted)')
    .option('--no-verify', 'skip the checksum')
    .action(async (payload: string | undefined, flags: { verify: boolean }) => {
      const data = parsePayload(await fromStdin(payload), { verifyChecksum: flags.verify })
      io.out(JSON.stringify(data, null, 2))
    })

  program
    .command('validate [payload]')
    .description('Check a payload and explain problems')
    .option('--json', 'print JSON')
    .action(async (payload: string | undefined, flags: { json?: boolean }) => {
      setCode(report(validatePayload(await fromStdin(payload)), flags.json, io))
    })

  withImageOptions(
    program
      .command('image [payload]')
      .description('Draw an existing payload')
      .option('-o, --out <file>', '.svg or .png file'),
  ).action(async (argument: string | undefined, flags: ImageFlags) => {
    const payload = await fromStdin(argument)
    if (!(flags.out || flags.terminal)) {
      throw new BanglaQrError([
        issue('MISSING_FIELD', 'out', 'Nothing to draw to.', 'Add -o qr.png or --terminal.'),
      ])
    }
    if (flags.out) await writeImage(payload, { ...flags, out: flags.out })
    if (flags.terminal) io.out(await terminalQr(payload))
  })

  withImageOptions(
    program
      .command('amount <amount> [payload]')
      .description('Turn a code into a dynamic one with this amount')
      .option('--bill-number <text>', 'bill number')
      .option('--reference-label <text>', 'reference label')
      .option('-o, --out <file>', 'also write a .svg or .png image'),
  ).action(
    async (amount: string, argument: string | undefined, flags: ImageFlags & PaymentReference) => {
      const { billNumber, referenceLabel } = flags
      const payload = withAmount(await fromStdin(argument), amount, { billNumber, referenceLabel })
      if (flags.out) await writeImage(payload, { ...flags, out: flags.out })
      io.out(payload)
      if (flags.terminal) io.out(await terminalQr(payload))
    },
  )

  withImageOptions(
    program
      .command('batch <csv>')
      .description('Write one QR image per CSV row')
      .requiredOption('--out-dir <folder>', 'where to write the images')
      .addOption(
        new Option('--format <type>', 'image type').choices(['png', 'svg']).default('png'),
      ),
  ).action(async (file: string, flags: BatchFlags) => {
    setCode(await runBatch(file, flags, io))
  })

  program
    .command('inspect [payload]')
    .description('Show every tag with its meaning')
    .option('--json', 'print JSON')
    .action(async (argument: string | undefined, flags: { json?: boolean }) => {
      const nodes = inspectPayload(await fromStdin(argument))
      if (flags.json) return io.out(JSON.stringify(nodes, null, 2))
      for (const node of nodes) {
        const meaning = node.meaning ? pc.dim(` (${node.meaning})`) : ''
        io.out(`${pc.cyan(node.tag)} ${node.name}: ${clean(node.value)}${meaning}`)
        for (const child of node.children ?? []) {
          io.out(`   ${pc.cyan(child.tag)} ${child.name}: ${clean(child.value)}`)
        }
      }
    })

  program
    .command('read <image>')
    .description('Read a QR code from a PNG file (- for stdin) and validate it')
    .option('--json', 'print JSON')
    .action(async (file: string, flags: { json?: boolean }) => {
      const { readImage } = await import('../image/index.ts')
      setCode(report(await readImage(await imageBytes(file)), flags.json, io))
    })

  program
    .command('crc <text>')
    .description('Compute CRC-16/CCITT-FALSE')
    .action((value: string) => io.out(crc16(value)))

  const tlv = program.command('tlv').description('Work with Tag-Length-Value data')
  tlv
    .command('encode <tag> <value>')
    .description('Encode one object')
    .action((tag: string, value: string) => io.out(encodeTlv(tag, value)))
  tlv
    .command('decode <data>')
    .description('Split data into objects')
    .action((data: string) => io.out(JSON.stringify(decodeTlv(data), null, 2)))

  return program
}
