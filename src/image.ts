/**
 * QR images for Bangla QR payloads. Import from `bangla-qr/image`.
 *
 * @packageDocumentation
 */
import { decodePNG, decodeQR, encodeQR, renderPNG, renderSVG } from 'qrbar'

import { buildPayload } from './build.ts'
import { BanglaQrError, issue } from './errors.ts'
import type { BuildInput } from './types.ts'
import { type ValidationResult, validatePayload } from './validate.ts'

/** Appearance of an SVG or PNG image. */
export interface ImageOptions {
  /** Pixels per module. qrbar defaults to 10 for SVG and 8 for PNG. */
  moduleSize?: number
  /** Hex colour of the dark modules. */
  foreground?: string
  /** Hex colour of the background. */
  background?: string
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
 * Builds or checks a payload, then encodes it with error correction level M.
 *
 * @param source - Builder input, or a payload string.
 * @returns The qrbar symbol.
 * @throws {@link BanglaQrError} If the code would be invalid.
 */
function toSymbol(source: BuildInput | string) {
  if (typeof source !== 'string') return encodeQR(buildPayload(source), { ecc: 'M' })
  const { valid, errors } = validatePayload(source)
  if (!valid) throw new BanglaQrError(errors)
  return encodeQR(source, { ecc: 'M' })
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
  return renderSVG(toSymbol(source), options)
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
  return renderPNG(toSymbol(source), options)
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
