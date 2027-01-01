---

## title: Getting started

[Getting started](index.md) · [API](api.md) · [CLI](cli.md) · [Errors](errors.md) · [Format](format.md) · [Releasing](releasing.md)

# Getting started

```bash
npm install bangla-qr
```

The package is ESM only, ships TypeScript types and needs Node 20.19 or later. It also runs in Bun and in browsers.

## Build a code

You need the merchant account details from your acquirer: the tag, the scheme GUID and the sub-fields. The values below are placeholders.

```ts
import { buildPayload } from 'bangla-qr'

const payload = buildPayload({
  merchantAccounts: [{ tag: '26', guid: 'com.example.bank', fields: { '01': 'M123' } }],
  merchantCategoryCode: '5411',
  merchantName: 'Rahim Store',
  merchantCity: 'Dhaka',
})
```

Without `amount` the code is static and the customer types the amount. With `amount` it is dynamic.

```ts
buildPayload({
  merchantAccounts: [{ tag: '26', guid: 'com.example.bank', fields: { '01': 'M123' } }],
  merchantCategoryCode: '5411',
  merchantName: 'Rahim Store',
  merchantCity: 'Dhaka',
  amount: '150.50',
  additionalData: { billNumber: 'INV-1001' },
  localized: { language: 'bn', name: 'রহিম স্টোর', city: 'ঢাকা' },
})
```

## Check a scanned code

```ts
import { validatePayload } from 'bangla-qr'

const scanned = 'text read from the QR image'
const { valid, errors, data } = validatePayload(scanned)

if (!valid) {
  for (const error of errors) console.log(error.path, error.message, error.hint)
}
```

## Draw the image

`bangla-qr/image` uses [qrbar](https://www.npmjs.com/package/qrbar) with error correction level M. Both functions take a payload or builder input, and refuse invalid codes.

```ts
import { toPng, toSvg } from 'bangla-qr/image'

const svg = toSvg(payload)
const png = toPng(payload, { moduleSize: 8 })
```

## Read an image

`readImage` reads the code with qrbar and validates the text. Give it PNG file bytes, or pixels such as a canvas `ImageData`.

```ts
import { readFile } from 'node:fs/promises'
import { readImage } from 'bangla-qr/image'

const { valid, errors, data } = await readImage(new Uint8Array(await readFile('qr.png')))
```

For other formats, pass your own decoder as the second argument. It returns a string, `{ text }` or `null`.
