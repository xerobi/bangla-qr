/**
 * Browser playground. Everything runs locally; nothing is sent anywhere.
 *
 * @packageDocumentation
 */
import { computed, defineComponent, h, reactive, ref } from 'vue'

import { toSvg } from '../../../src/image/index.ts'
import {
  buildPayload,
  formatIssue,
  type InspectNode,
  inspectPayload,
  validatePayload,
} from '../../../src/index.ts'

const INPUTS = [
  ['account', 'Merchant account (tag:guid,01=value)', '26:com.example.bank,01=M123'],
  ['mcc', 'Category code', '5411'],
  ['name', 'Merchant name', 'Rahim Store'],
  ['city', 'City', 'Dhaka'],
  ['amount', 'Amount (optional)', ''],
] as const

/**
 * Reads the simple account text of the form.
 *
 * @param spec - `tag:value` or `tag:guid,01=value`.
 * @returns The merchant account.
 */
function account(spec: string) {
  const colon = spec.indexOf(':')
  const tag = spec.slice(0, colon)
  const rest = spec.slice(colon + 1)
  if (Number(tag) < 26) return { tag, value: rest }
  const [guid = '', ...pairs] = rest.split(',')
  return { tag, guid, fields: Object.fromEntries(pairs.map((pair) => pair.split('='))) }
}

/**
 * Flattens the inspect tree into table rows.
 *
 * @param nodes - Objects of one level.
 * @param prefix - Parent tag.
 * @returns Rows.
 */
function rows(nodes: InspectNode[], prefix = ''): ReturnType<typeof h>[] {
  return nodes.flatMap((node) => [
    h('tr', [
      h('td', prefix + node.tag),
      h('td', node.name),
      h('td', node.meaning ? `${node.value} (${node.meaning})` : node.value),
    ]),
    ...rows(node.children ?? [], `${node.tag}.`),
  ])
}

export default defineComponent({
  name: 'Playground',
  setup() {
    const form = reactive<Record<string, string>>(
      Object.fromEntries(INPUTS.map(([key, , value]) => [key, value])),
    )
    const pasted = ref('')

    const built = computed(() => {
      try {
        const payload = buildPayload({
          merchantAccounts: [account(form.account ?? '')],
          merchantCategoryCode: form.mcc ?? '',
          merchantName: form.name ?? '',
          merchantCity: form.city ?? '',
          amount: form.amount || undefined,
        })
        return { payload, svg: toSvg(payload, { moduleSize: 5 }), error: '' }
      } catch (error) {
        return { payload: '', svg: '', error: (error as Error).message }
      }
    })

    const checked = computed(() => {
      const text = pasted.value.trim() || built.value.payload
      if (!text) return { issues: [], nodes: [] as InspectNode[], valid: false }
      const result = validatePayload(text)
      let nodes: InspectNode[] = []
      try {
        nodes = inspectPayload(text)
      } catch {
        // The structure is broken; the issues below say where.
      }
      return { issues: [...result.errors, ...result.warnings], nodes, valid: result.valid }
    })

    return () =>
      h('div', { class: 'playground' }, [
        h('h2', 'Build'),
        ...INPUTS.map(([key, label]) =>
          h('label', [
            label,
            h('input', {
              value: form[key],
              onInput: (event: Event) => {
                form[key] = (event.target as HTMLInputElement).value
              },
            }),
          ]),
        ),
        built.value.error
          ? h('pre', { class: 'problem' }, built.value.error)
          : [
              h('pre', built.value.payload),
              // qrbar draws only shapes from the payload, so no user text reaches the markup.
              h('div', { innerHTML: built.value.svg }),
            ],
        h('h2', 'Check a payload'),
        h('textarea', {
          rows: 4,
          placeholder: 'Paste a payload. Empty shows the code built above.',
          value: pasted.value,
          onInput: (event: Event) => {
            pasted.value = (event.target as HTMLTextAreaElement).value
          },
        }),
        h('p', checked.value.valid ? 'Valid.' : 'Not valid.'),
        ...checked.value.issues.map((item) => h('p', { class: 'problem' }, formatIssue(item))),
        h('table', [h('tbody', rows(checked.value.nodes))]),
      ])
  },
})
