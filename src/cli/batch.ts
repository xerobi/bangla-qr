import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { BanglaQrError, formatIssue } from '../core/errors.ts'
import { ADDITIONAL_DATA_TAGS } from '../core/fields.ts'
import type { BuildInput } from '../core/types.ts'
import { buildPayload } from '../payload/build.ts'
import { parseCsv } from './csv.ts'
import { writeImage } from './files.ts'
import { type BuildFlags, type ImageFlags, toInput } from './input.ts'
import { clean, type Io } from './io.ts'

/** Options of the `batch` command. */
export type BatchFlags = ImageFlags & { outDir: string; format: 'png' | 'svg' }

const COLUMNS = [
  'file',
  'account',
  'mcc',
  'name',
  'city',
  'postal',
  'amount',
  'initiation',
  'tip',
  'lang',
  'localName',
  'localCity',
  ...Object.keys(ADDITIONAL_DATA_TAGS),
]

/**
 * Turns `bill-number` or `billNumber` into `billNumber`.
 *
 * @param header - Column title.
 * @returns The flag name.
 */
function toKey(header: string): string {
  return header.trim().replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())
}

/**
 * Writes one image per CSV row. A bad row is reported and the others continue.
 *
 * @param file - CSV file whose headers are `build` option names.
 * @param flags - Output folder, format and appearance.
 * @param io - Output.
 * @returns 0 when every row succeeded, otherwise 1.
 * @throws If the file has no rows or an unknown column.
 */
export async function runBatch(file: string, flags: BatchFlags, io: Io): Promise<number> {
  const [header, ...rows] = parseCsv(await readFile(file, 'utf8'))
  if (!header || rows.length === 0) throw new Error('CSV needs a header row and at least one row.')
  const keys = header.map(toKey)
  const unknown = keys.filter((key) => !COLUMNS.includes(key))
  if (unknown.length > 0) {
    throw new Error(`Unknown column: ${unknown.join(', ')}. Allowed: ${COLUMNS.join(', ')}`)
  }
  await mkdir(flags.outDir, { recursive: true })

  const used = new Set<string>()
  let failed = 0
  for (const [index, cells] of rows.entries()) {
    const number = index + 2
    try {
      const row: Record<string, string> = {}
      keys.forEach((key, column) => {
        const value = cells[column]?.trim()
        if (value) row[key] = value
      })
      const { file: wanted, account, ...rest } = row
      const name = (wanted ?? `${number}-${row.name ?? 'code'}`)
        .replace(/[^A-Za-z0-9_-]+/g, '-')
        .toLowerCase()
      if (used.has(name)) throw new Error(`File name "${name}" is used twice.`)
      used.add(name)
      const build = { ...rest, account: account?.split(';') } as BuildFlags
      const payload = buildPayload((await toInput(build)) as BuildInput)
      const out = join(flags.outDir, `${name}.${flags.format}`)
      await writeImage(payload, { ...flags, out })
      io.out(`row ${number}: ${out}`)
    } catch (error) {
      failed++
      const reason =
        error instanceof BanglaQrError
          ? error.issues.map(formatIssue).join(' ')
          : error instanceof Error
            ? error.message
            : String(error)
      io.err(clean(`row ${number}: ${reason}`))
    }
  }
  io.out(`${rows.length - failed} written, ${failed} failed.`)
  return failed === 0 ? 0 : 1
}
