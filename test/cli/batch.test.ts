import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { parseCsv } from '../../src/cli/csv.ts'
import { run } from '../../src/cli/run.ts'

describe('batch', () => {
  it('reads quoted CSV values', () => {
    expect(parseCsv('a,b\r\n"1,2","say ""hi"""\n\n')).toEqual([
      ['a', 'b'],
      ['1,2', 'say "hi"'],
    ])
  })

  it('writes good rows and reports bad ones', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'bangla-qr-'))
    const csv = join(folder, 'in.csv')
    await writeFile(
      csv,
      'file,account,mcc,name,city\n../one,"26:g,01=x",5411,A,B\ntwo,"26:g",54,A,B\n',
    )
    const errors: string[] = []
    const code = await run(['batch', csv, '--out-dir', join(folder, 'out')], {
      out: () => {},
      err: (line) => errors.push(line),
      interactive: false,
    })
    expect(code).toBe(1)
    expect(errors.join()).toContain('row 3')
    expect(await readdir(join(folder, 'out'))).toEqual(['-one.png'])
    await rm(folder, { recursive: true })
  })
})
