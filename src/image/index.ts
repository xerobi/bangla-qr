/**
 * QR images for Bangla QR payloads. Import from `bangla-qr/image`.
 *
 * @packageDocumentation
 */
import {
  decodePNG,
  decodeQR,
  encodeQR,
  renderPNG,
  renderPNGDataURL,
  renderSVG,
  renderUnicodeCompact,
} from 'qrbar'

import { BanglaQrError, issue } from '../core/errors.ts'
import type { BuildInput } from '../core/types.ts'
import { buildPayload } from '../payload/build.ts'
import { type ValidationResult, validatePayload } from '../payload/validate.ts'

/** Shape of modules and corner patterns. */
export type DotStyle = 'square' | 'dots' | 'rounded' | 'classy' | 'classy-rounded' | 'extra-rounded'

/** A picture in the middle of the code. */
export interface Logo {
  /** URL or `data:` URL, used by SVG. */
  src?: string
  /** Decoded pixels, used by PNG. */
  image?: Parameters<typeof decodeQR>[0]
  /** Width as a fraction of the code. qrbar defaults to 0.2. */
  size?: number
  /** Clear space around the logo in modules. */
  padding?: number
  /** Colour of a plate behind the logo. */
  background?: string
  /** Corner rounding from 0 (sharp) to 0.5 (circle). */
  radius?: number
}

/** Appearance of an SVG or PNG image. */
export interface ImageOptions {
  /** Pixels per module. qrbar defaults to 10 for SVG and 8 for PNG. */
  moduleSize?: number
  /** Hex colour of the dark modules. */
  foreground?: string
  /** Hex colour of the background. */
  background?: string
  /** Quiet zone in modules. Defaults to 4; below 2 some scanners fail. */
  border?: number
  /** Error correction level. Defaults to `M`; use `Q` or `H` for prints that wear. */
  ecc?: 'L' | 'M' | 'Q' | 'H'
  /** Shape of the data modules. */
  dotStyle?: DotStyle
  /** Shape of the corner rings. */
  cornerStyle?: DotStyle
  /** Shape of the corner centres. */
  cornerDotStyle?: DotStyle
  /** Colour of the corner rings. */
  cornerColor?: string
  /** Colour of the corner centres. */
  cornerDotColor?: string
  /** Logo in the middle. Error correction becomes `H` unless `ecc` is set. */
  logo?: Logo
}

/** A PNG file as bytes, or decoded pixels such as a canvas `ImageData`. */
export type QrImage = Uint8Array | Parameters<typeof decodeQR>[0]

/**
 * Custom reader, for formats qrbar does not decode.
 * Return `null` or `undefined` when no code is found.
 */
export type QrDecoder<T> = (image: T) => QrDecoderResult | Promise<QrDecoderResult>

/** What a {@link QrDecoder} may return. */
export type QrDecoderResult = string | { text: string } | null | undefined

/**
 * Builds or checks a payload, then encodes it.
 *
 * @param source - Builder input, or a payload string.
 * @returns The qrbar symbol.
 * @throws {@link BanglaQrError} If the code would be invalid.
 */
function toSymbol(source: BuildInput | string, ecc: ImageOptions['ecc'] = 'M', minVersion = 1) {
  if (typeof source !== 'string') return encodeQR(buildPayload(source), { ecc, minVersion })
  const { valid, errors } = validatePayload(source)
  if (!valid) throw new BanglaQrError(errors)
  return encodeQR(source, { ecc, minVersion })
}

/**
 * Decodes a PNG logo into the form both renderers accept.
 *
 * @param png - PNG file bytes.
 * @param logo - Size and placement.
 * @returns The logo option.
 */
export async function pngLogo(png: Uint8Array, logo: Logo = {}): Promise<Logo> {
  let binary = ''
  for (const byte of png) binary += String.fromCharCode(byte)
  return { ...logo, src: `data:image/png;base64,${btoa(binary)}`, image: await decodePNG(png) }
}

/**
 * Encodes with settings that suit the options: a logo needs more error correction.
 *
 * @param source - Builder input, or a payload string.
 * @param options - Appearance.
 * @returns The qrbar symbol.
 */
function styledSymbol(source: BuildInput | string, options: ImageOptions) {
  const ecc = options.ecc ?? (options.logo ? 'H' : 'M')
  return toSymbol(source, ecc, options.logo ? 2 : 1)
}

/**
 * Draws a Bangla QR code as SVG.
 *
 * @param source - Builder input, or a payload string.
 * @param options - Size and colours.
 * @returns SVG markup.
 * @throws {@link BanglaQrError} If the code would be invalid.
 */
export function toSvg(source: BuildInput | string, options: ImageOptions = {}): string {
  return renderSVG(styledSymbol(source, options), options as Parameters<typeof renderSVG>[1])
}

/**
 * Draws a Bangla QR code as PNG.
 *
 * @param source - Builder input, or a payload string.
 * @param options - Size and colours.
 * @returns PNG file bytes.
 * @throws {@link BanglaQrError} If the code would be invalid.
 */
export function toPng(source: BuildInput | string, options: ImageOptions = {}): Uint8Array {
  return renderPNG(styledSymbol(source, options), options as Parameters<typeof renderPNG>[1])
}

/**
 * Draws a Bangla QR code as a PNG `data:` URL, ready for an `<img>` tag.
 *
 * @param source - Builder input, or a payload string.
 * @param options - Size, colours and error correction.
 * @returns The data URL.
 * @throws {@link BanglaQrError} If the code would be invalid.
 */
export function toDataUrl(source: BuildInput | string, options: ImageOptions = {}): string {
  return renderPNGDataURL(
    styledSymbol(source, options),
    options as Parameters<typeof renderPNGDataURL>[1],
  )
}

/**
 * Draws a Bangla QR code as text for a terminal.
 *
 * @param source - Builder input, or a payload string.
 * @returns Lines of half-block characters with explicit black and white colours.
 * @throws {@link BanglaQrError} If the code would be invalid.
 */
export function toTerminal(source: BuildInput | string): string {
  return renderUnicodeCompact(toSymbol(source), { ansi: true })
}

/**
 * Reads the QR text with qrbar.
 *
 * @param image - PNG bytes or pixels.
 * @returns The scan, or `null` when no code is found.
 */
async function scan(image: QrImage): Promise<QrDecoderResult> {
  return decodeQR(image instanceof Uint8Array ? await decodePNG(image) : image)
}

/**
 * Reads a QR image with qrbar and validates what it contains.
 *
 * @param image - PNG file bytes, or pixels as `{ data, width, height }`.
 * @returns The validation result. It has a `NO_QR_CODE` error when nothing was read.
 */
export function readImage(image: QrImage): Promise<ValidationResult>
/**
 * Reads a QR image with your own decoder and validates what it contains.
 *
 * @param image - Whatever the decoder accepts.
 * @param decode - Function that extracts the QR text.
 * @returns The validation result.
 */
export function readImage<T>(image: T, decode: QrDecoder<T>): Promise<ValidationResult>
/**
 * Implementation of both forms.
 *
 * @param image - Image to read.
 * @param decode - Optional custom reader.
 * @returns The validation result.
 */
export async function readImage(
  image: unknown,
  decode: QrDecoder<unknown> = (value) => scan(value as QrImage),
): Promise<ValidationResult> {
  const result = await decode(image)
  const text = typeof result === 'string' ? result : result?.text
  if (text) return validatePayload(text)
  return {
    valid: false,
    errors: [issue('NO_QR_CODE', '', 'No QR code was found.', 'Use a sharp, uncropped image.')],
    warnings: [],
  }
}
