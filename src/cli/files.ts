import { readFile, writeFile } from 'node:fs/promises'

import { BanglaQrError, issue } from '../core/errors.ts'
import type { ImageFlags } from './input.ts'

/**
 * Writes a payload as an SVG or PNG file, chosen by the file extension.
 *
 * @param payload - Validated payload.
 * @param flags - Output path and appearance.
 * @throws {@link BanglaQrError} If the extension is not supported.
 */
export async function writeImage(
  payload: string,
  flags: ImageFlags & { out: string },
): Promise<void> {
  const extension = flags.out.toLowerCase().split('.').pop()
  if (extension !== 'svg' && extension !== 'png') {
    throw new BanglaQrError([
      issue('INVALID_VALUE', 'out', 'Unsupported image type.', 'End the file with .svg or .png.'),
    ])
  }
  const { pngLogo, toPng, toSvg } = await import('../image/index.ts')
  const options = {
    moduleSize: flags.moduleSize,
    foreground: flags.fg,
    background: flags.bg,
    border: flags.border,
    ecc: flags.ecc,
    dotStyle: flags.dotStyle,
    cornerStyle: flags.cornerStyle,
    cornerDotStyle: flags.cornerDotStyle,
    cornerColor: flags.cornerColor,
    cornerDotColor: flags.cornerDotColor,
    logo: flags.logo
      ? await pngLogo(
          new Uint8Array(await readFile(flags.logo)),
          flags.logoSize === undefined ? {} : { size: flags.logoSize },
        )
      : undefined,
  }
  const defined = Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined))
  await writeFile(
    flags.out,
    extension === 'svg' ? toSvg(payload, defined) : toPng(payload, defined),
  )
}

/**
 * Renders a payload for the terminal.
 *
 * @param payload - Validated payload.
 * @returns The drawing.
 */
export async function terminalQr(payload: string): Promise<string> {
  const { toTerminal } = await import('../image/index.ts')
  return toTerminal(payload)
}

/**
 * Returns the argument, or reads standard input when it is omitted or `-`.
 *
 * @param value - Command argument.
 * @returns The payload without a trailing newline.
 */
export async function fromStdin(value: string | undefined): Promise<string> {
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
export async function imageBytes(file: string): Promise<Uint8Array> {
  if (file !== '-') return new Uint8Array(await readFile(file))
  const chunks: Buffer[] = []
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer)
  return new Uint8Array(Buffer.concat(chunks))
}
