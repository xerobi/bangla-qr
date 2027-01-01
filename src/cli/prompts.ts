import { intro, isCancel, outro, select, text } from '@clack/prompts'
import pc from 'picocolors'

import type { BuildInput } from '../core/types.ts'
import { parseAccount } from './input.ts'
import { Cancelled } from './io.ts'

/**
 * Asks one question.
 *
 * @param message - Question.
 * @param required - Whether an empty answer is refused.
 * @returns The trimmed answer, or `undefined` if left empty.
 * @throws If the person cancels.
 */
export async function ask(message: string, required = true): Promise<string | undefined> {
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
export async function complete(input: Partial<BuildInput>): Promise<BuildInput> {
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
 * Asks what to do when the CLI is started without arguments.
 *
 * @returns The equivalent arguments.
 * @throws If the person cancels.
 */
export async function menu(): Promise<string[]> {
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
