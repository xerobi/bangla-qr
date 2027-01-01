/**
 * QR images for Bangla QR payloads. Import from `bangla-qr/image`.
 *
 * @packageDocumentation
 */
import { encodeQR, renderPNG, renderSVG } from 'qrbar'

import { buildPayload } from './build.ts'
import { BanglaQrError, issue } from './errors.ts'
import type { BuildInput } from './types.ts'
import { type ValidationResult, validatePayload } from './validate.ts'

/** Appearance of a PNG image. */
export interface PngOptions {
  /** Pixels per module. qrbar uses 8 by default. */
  moduleSize?: number
  /** Hex colour of the dark modules. */
  foreground?: string
  /** Hex colour of the background. */
  background?: string
}

/**
 * Reads the text of a QR code from an image, typically by calling the qrbar reader.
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
 * @returns SVG markup.
 * @throws {@link BanglaQrError} If the code would be invalid.
 */
export function toSvg(source: BuildInput | string): string {
  return renderSVG(toSymbol(source))
}

/**
 * Draws a Bangla QR code as PNG.
 *
 * @param source - Builder input, or a payload string.
 * @param options - Size and colours.
 * @returns PNG file bytes.
 * @throws {@link BanglaQrError} If the code would be invalid.
 */
export function toPng(source: BuildInput | string, options: PngOptions = {}): Uint8Array {
  return renderPNG(toSymbol(source), options)
}

/**
 * Reads a QR image and validates what it contains.
 *
 * @param image - Whatever the decoder accepts, such as PNG bytes or pixels.
 * @param decode - Function that extracts the QR text.
 * @returns The validation result. It has a `NO_QR_CODE` error when nothing was read.
 */
export async function readImage<T>(image: T, decode: QrDecoder<T>): Promise<ValidationResult> {
  const result = await decode(image)
  const text = typeof result === 'string' ? result : result?.text
  if (text) return validatePayload(text)
  return {
    valid: false,
    errors: [issue('NO_QR_CODE', '', 'No QR code was found.', 'Use a sharp, uncropped image.')],
    warnings: [],
  }
}
