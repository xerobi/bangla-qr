import { describeTag } from './describe.ts'
import { BanglaQrError, issue } from './errors.ts'
import type { TlvObject } from './types.ts'

/**
 * Encodes one Tag-Length-Value object. Length counts characters, not bytes.
 *
 * @param tag - Two-digit tag.
 * @param value - Value of 1 to 99 characters.
 * @param path - Tag path used in error messages.
 * @returns The encoded object.
 * @throws {@link BanglaQrError} If the tag or value cannot be encoded.
 */
export function encodeTlv(tag: string, value: string, path: string = tag): string {
  if (!/^\d{2}$/.test(tag)) {
    throw new BanglaQrError([
      issue('INVALID_VALUE', path, `Tag "${tag}" is not two digits.`, 'Use "00" to "99".'),
    ])
  }
  if (typeof value !== 'string' || value.length === 0) {
    throw new BanglaQrError([
      issue(
        'INVALID_VALUE',
        path,
        `${describeTag(path)?.label ?? `Tag ${path}`} is empty or not text.`,
        'Provide a text value, or leave the property out if it is optional.',
      ),
    ])
  }
  const length = [...value].length
  if (length > 99) {
    throw new BanglaQrError([
      issue(
        'TOO_LONG',
        path,
        `${describeTag(path)?.label ?? `Tag ${path}`} is ${length} characters.`,
        `One object holds at most 99, so remove ${length - 99}.`,
      ),
    ])
  }
  return `${tag}${String(length).padStart(2, '0')}${value}`
}

/**
 * Says where to look when a header cannot be read.
 *
 * @param previous - Last object that was read.
 * @param path - Parent tag path.
 * @returns The hint.
 */
function previousHint(previous: TlvObject | undefined, path: string): string {
  if (!previous) return 'A payload starts with a tag and length, such as 000201.'
  const tag = path ? `${path}.${previous.tag}` : previous.tag
  const label = describeTag(tag)?.label ?? 'unknown field'
  return `The length of the previous object, tag ${tag} (${label}), is probably wrong.`
}

/**
 * Splits a TLV string into its objects. Templates are not expanded.
 *
 * @param input - Encoded data.
 * @param path - Parent tag path used in error messages.
 * @returns Objects in the order they appear.
 * @throws {@link BanglaQrError} If a header is invalid, a value is cut short or a tag repeats.
 */
export function decodeTlv(input: string, path = ''): TlvObject[] {
  const chars = [...input]
  const objects: TlvObject[] = []
  const seen = new Set<string>()
  let offset = 0

  while (offset < chars.length) {
    const header = chars.slice(offset, offset + 4).join('')
    if (!/^\d{4}$/.test(header) || header.endsWith('00')) {
      throw new BanglaQrError([
        issue(
          'MALFORMED_TLV',
          path,
          `Invalid tag and length "${header}" at position ${offset}.`,
          previousHint(objects.at(-1), path),
        ),
      ])
    }
    const tag = header.slice(0, 2)
    const length = Number(header.slice(2))
    const here = path ? `${path}.${tag}` : tag
    if (offset + 4 + length > chars.length) {
      throw new BanglaQrError([
        issue(
          'MALFORMED_TLV',
          here,
          `Value should be ${length} characters but the data ends early.`,
          `The code is cut short, or the length of tag ${here} is too large.`,
        ),
      ])
    }
    if (seen.has(tag)) {
      throw new BanglaQrError([
        issue('DUPLICATE_TAG', here, `Tag ${tag} appears twice.`, 'Each tag may appear once.'),
      ])
    }
    seen.add(tag)
    objects.push({ tag, value: chars.slice(offset + 4, offset + 4 + length).join('') })
    offset += 4 + length
  }
  return objects
}
