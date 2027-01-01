/**
 * Command line interface. Everything the library does is available as a command.
 *
 * @packageDocumentation
 */
import { readFile, writeFile } from 'node:fs/promises'

import { cancel, intro, isCancel, outro, select, text } from '@clack/prompts'
import { Command, CommanderError, Option } from 'commander'
import pc from 'picocolors'

import { buildPayload } from './build.ts'
import { crc16 } from './crc.ts'
import { BanglaQrError, formatIssue, issue } from './errors.ts'
import { ADDITIONAL_DATA_TAGS } from './fields.ts'
import { parsePayload } from './parse.ts'
import { decodeTlv, encodeTlv } from './tlv.ts'
import type { AdditionalData, BuildInput, MerchantAccount, Tip } from './types.ts'
import { type ValidationResult, validatePayload } from './validate.ts'

/** Where the CLI writes, and whether it may ask questions. */
export interface Io {
  /** Writes one line of normal output. */
  out: (line: string) => void
  /** Writes one line of error output. */
  err: (line: string) => void
  /** `true` when a person is at the terminal. */
  interactive: boolean
}

/** Options shared by commands that can write an image. */
interface ImageFlags {
  out?: string
  moduleSize?: number
  fg?: string
  bg?: string
}

/** Options of the `build` command. */
type BuildFlags = ImageFlags &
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

/** Raised when the person cancels a prompt. */
class Cancelled extends Error {}

/**
 * Removes control characters so that scanned text cannot drive the terminal.
 *
 * @param value - Untrusted text.
 * @returns Safe text.
 */
function clean(value: string): string {
  return value.replace(/\p{Cc}/gu, '?')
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
 * Merges the JSON file, if any, with the flags. Flags win.
 *
 * @param flags - Parsed options.
 * @returns Builder input, possibly incomplete.
 */
async function toInput(flags: BuildFlags): Promise<Partial<BuildInput>> {
  const input: Partial<BuildInput> = flags.input
    ? (JSON.parse(await readFile(flags.input, 'utf8')) as Partial<BuildInput>)
    : {}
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

/**
 * Asks one question.
 *
 * @param message - Question.
 * @param required - Whether an empty answer is refused.
 * @returns The trimmed answer, or `undefined` if left empty.
 * @throws If the person cancels.
 */
async function ask(message: string, required = true): Promise<string | undefined> {
  const answer = await text({
    message,
    validate: (value) => (required && !value?.trim() ? 'Required' : undefined),
  })
  if (isCancel(answer)) throw new Cancelled()
  return String(answer ?? '').trim() || undefined
}

/**
 * Prompts for whatever the builder still needs.
 *
 * @param input - Values already given.
 * @returns The completed input.
 * @throws If the person cancels.
 */
async function complete(input: Partial<BuildInput>): Promise<BuildInput> {
  intro(pc.bold('Build a Bangla QR code'))
  if (!input.merchantAccounts?.length) {
    const tag = (await ask('Merchant account tag (02 to 51, from your acquirer)')) as string
    if (Number(tag) < 26) {
      input.merchantAccounts = [{ tag, value: (await ask('Merchant identifier')) as string }]
    } else {
      const guid = (await ask('Scheme GUID')) as string
      const extra = await ask('Sub-fields such as 01=M123,02=T1 (optional)', false)
      input.merchantAccounts = [parseAccount(`${tag}:${guid}${extra ? `,${extra}` : ''}`)]
    }
  }
  input.merchantCategoryCode ??= await ask('Merchant category code (4 digits)')
  input.merchantName ??= await ask('Merchant name (English)')
  input.merchantCity ??= await ask('Merchant city (English)')
  input.amount ??= await ask('Amount in taka (leave empty for a static code)', false)
  outro('Done')
  return input as BuildInput
}

/**
 * Writes a payload as an SVG or PNG file, chosen by the file extension.
 *
 * @param payload - Validated payload.
 * @param flags - Output path and appearance.
 * @throws {@link BanglaQrError} If the extension is not supported.
 */
async function writeImage(payload: string, flags: ImageFlags & { out: string }): Promise<void> {
  const extension = flags.out.toLowerCase().split('.').pop()
  if (extension !== 'svg' && extension !== 'png') {
    throw new BanglaQrError([
      issue('INVALID_VALUE', 'out', 'Unsupported image type.', 'End the file with .svg or .png.'),
    ])
  }
  const { toPng, toSvg } = await import('./image.ts')
  const options = { moduleSize: flags.moduleSize, foreground: flags.fg, background: flags.bg }
  const defined = Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined))
  await writeFile(
    flags.out,
    extension === 'svg' ? toSvg(payload, defined) : toPng(payload, defined),
  )
}

/**
 * Returns the argument, or reads standard input when it is omitted or `-`.
 *
 * @param value - Command argument.
 * @returns The payload without a trailing newline.
 */
async function fromStdin(value: string | undefined): Promise<string> {
  if (value !== undefined && value !== '-') return value
  if (process.stdin.isTTY) return ''
  let data = ''
  process.stdin.setEncoding('utf8')
  for await (const chunk of process.stdin) data += chunk
  return data.replace(/\r?\n$/, '')
}

/**
 * Reads an image from a file, or from standard input when the name is `-`.
 *
 * @param file - Path or `-`.
 * @returns The file bytes.
 */
async function imageBytes(file: string): Promise<Uint8Array> {
  if (file !== '-') return new Uint8Array(await readFile(file))
  const chunks: Buffer[] = []
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer)
  return new Uint8Array(Buffer.concat(chunks))
}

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

/**
 * Adds the image appearance options to a command.
 *
 * @param command - Command to extend.
 * @returns The same command.
 */
function withImageOptions(command: Command): Command {
  return command
    .option('--module-size <pixels>', 'pixels per module', Number)
    .option('--fg <hex>', 'foreground colour')
    .option('--bg <hex>', 'background colour')
}

/**
 * Builds the command tree.
 *
 * @param io - Output and interactivity.
 * @param version - Package version.
 * @param setCode - Records a non-zero exit code.
 * @returns The program.
 */
function createProgram(io: Io, version: string, setCode: (code: number) => void): Command {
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
      .requiredOption('-o, --out <file>', '.svg or .png file'),
  ).action(async (payload: string | undefined, flags: ImageFlags & { out: string }) => {
    await writeImage(await fromStdin(payload), flags)
  })

  program
    .command('read <image>')
    .description('Read a QR code from a PNG file (- for stdin) and validate it')
    .option('--json', 'print JSON')
    .action(async (file: string, flags: { json?: boolean }) => {
      const { readImage } = await import('./image.ts')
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

/**
 * Asks what to do when the CLI is started without arguments.
 *
 * @returns The equivalent arguments.
 * @throws If the person cancels.
 */
async function menu(): Promise<string[]> {
  const action = await select({
    message: 'What do you want to do?',
    options: [
      { value: 'build', label: 'Build a code' },
      { value: 'validate', label: 'Validate a payload' },
      { value: 'parse', label: 'Parse a payload' },
      { value: 'read', label: 'Read a PNG image' },
    ],
  })
  if (isCancel(action)) throw new Cancelled()
  if (action === 'read') return ['read', (await ask('Path to the PNG file')) as string]
  if (action !== 'build') return [String(action), (await ask('Paste the payload')) as string]
  const out = await ask('Image file such as qr.png (optional)', false)
  return ['build', '--interactive', ...(out ? ['--out', out] : [])]
}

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
    const manifest = await readFile(new URL('../package.json', import.meta.url), 'utf8')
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
