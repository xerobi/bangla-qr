# bangla-qr

Build, parse and validate Bangla QR merchant payment codes (EMVCo payloads) for Bangladesh, with errors explained. QR images are drawn with [qrbar](https://www.npmjs.com/package/qrbar).

```bash
npm install bangla-qr
```

```ts
import { buildPayload, parsePayload, validatePayload } from 'bangla-qr'

const payload = buildPayload({
  // Use the tag, GUID and sub-fields your acquirer gives you. These are placeholders.
  merchantAccounts: [{ tag: '26', guid: 'com.example.bank', fields: { '01': 'M123' } }],
  merchantCategoryCode: '5411',
  merchantName: 'Rahim Store',
  merchantCity: 'Dhaka',
  amount: '150.50',
})

parsePayload(payload).amount // '150.50'
validatePayload(payload).valid // true
```

Draw the image:

```ts
import { toPng, toSvg } from 'bangla-qr/image'

const svg = toSvg(payload)
const png = toPng(payload, { moduleSize: 8 })
```

## Command line

```bash
npx bangla-qr                     # interactive menu
npx bangla-qr build -a '26:com.example.bank,01=M123' --mcc 5411 --name 'Rahim Store' --city Dhaka -o qr.png
npx bangla-qr validate '<payload>'
```

See the [CLI guide](https://xerobi.github.io/bangla-qr/cli.html).

## Scope

It checks the EMVCo merchant-presented format, BDT currency and `BD` country. It does not know which merchant accounts exist, and a valid result does not prove that a code belongs to the merchant or that a payment app will accept it. It is not affiliated with Bangladesh Bank.

## Documentation

<https://xerobi.github.io/bangla-qr/>

## Development

```bash
bun install
bun run test
bun run build
```

## License

[MIT](LICENSE)
