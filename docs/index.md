---

## title: Getting started

[Getting started](index.md) · [API](api.md) · [Errors](errors.md) · [Format](format.md) · [Releasing](releasing.md)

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

`readImage(image, decode)` runs your decoder, normally the qrbar reader, and validates the text. The decoder returns a string, `{ text }` or `null`.

```ts
import { type QrDecoder, readImage } from 'bangla-qr/image'

declare const decode: QrDecoder<Uint8Array>
declare const bytes: Uint8Array

const { valid, errors, data } = await readImage(bytes, decode)
```
