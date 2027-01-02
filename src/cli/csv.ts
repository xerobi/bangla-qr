/**
 * Reads CSV with quoted values, doubled quotes and either line ending.
 *
 * @param text - File contents.
 * @returns Rows of cells; blank lines are skipped.
 * @throws If a quoted value is never closed.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const source = text.replace(/^\uFEFF/, '')

  /** Finishes the current row. */
  const endRow = () => {
    row.push(cell)
    if (row.some((value) => value.trim() !== '')) rows.push(row)
    row = []
    cell = ''
  }

  for (let index = 0; index < source.length; index++) {
    const char = source[index] as string
    if (quoted) {
      if (char !== '"') cell += char
      else if (source[index + 1] === '"') {
        cell += '"'
        index++
      } else quoted = false
    } else if (char === '"' && cell === '') quoted = true
    else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n') endRow()
    else if (char !== '\r') cell += char
  }
  if (quoted) throw new Error('CSV has a quoted value that is never closed.')
  endRow()
  return rows
}
