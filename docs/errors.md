---

## title: Errors

[Getting started](index.md) · [API](api.md) · [CLI](cli.md) · [Errors](errors.md) · [Format](format.md) · [Releasing](releasing.md)

# Errors

Every issue has `code`, `severity`, `path`, `message` and `hint`. The path is a tag such as `59` or `62.01`.

| Code             | Meaning                                            |
| ---------------- | -------------------------------------------------- |
| `EMPTY_PAYLOAD`  | Nothing to read                                    |
| `MALFORMED_TLV`  | A tag or length is wrong, or the data is cut short |
| `DUPLICATE_TAG`  | A tag appears twice                                |
| `MISSING_FIELD`  | A required field is absent                         |
| `INVALID_VALUE`  | A value has the wrong format                       |
| `TOO_LONG`       | A value exceeds its limit                          |
| `CRC_MISMATCH`   | The code was altered or damaged                    |
| `WRONG_ORDER`    | Tag 00 is not first or tag 63 is not last          |
| `NOT_BANGLADESH` | Currency is not 050 or country is not BD           |
| `NO_QR_CODE`     | No code was read from the image                    |
| `SUSPICIOUS`     | A warning; the code is still valid                 |

A structural problem (`MALFORMED_TLV` or `DUPLICATE_TAG`) stops validation, so fix it and run again.

```ts
import { BanglaQrError, parsePayload } from 'bangla-qr'

try {
  parsePayload('000201')
} catch (error) {
  if (error instanceof BanglaQrError) console.log(error.issues)
}
```
