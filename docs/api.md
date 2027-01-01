---

## title: API

[Getting started](index.md) · [API](api.md) · [CLI](cli.md) · [Errors](errors.md) · [Format](format.md) · [Releasing](releasing.md)

# API

## buildPayload(input)

Returns the payload string. Throws `BanglaQrError` if the result would be invalid. Currency and country are always BDT and BD.

| Field                  | Required | Notes                                                                                                                                                                                 |
| ---------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `merchantAccounts`     | yes      | `{ tag, value }` for tags 02 to 25, or `{ tag, guid, fields }` for 26 to 51                                                                                                           |
| `merchantCategoryCode` | yes      | 4 digits                                                                                                                                                                              |
| `merchantName`         | yes      | up to 25 ASCII characters                                                                                                                                                             |
| `merchantCity`         | yes      | up to 15 ASCII characters                                                                                                                                                             |
| `postalCode`           | no       | up to 10 characters                                                                                                                                                                   |
| `amount`               | no       | above zero, at most 2 decimals                                                                                                                                                        |
| `pointOfInitiation`    | no       | `static` or `dynamic`; follows `amount` by default                                                                                                                                    |
| `tip`                  | no       | `{ type: 'prompt' }`, `{ type: 'fixed', amount }` or `{ type: 'percentage', percentage }`                                                                                             |
| `additionalData`       | no       | `billNumber`, `mobileNumber`, `storeLabel`, `loyaltyNumber`, `referenceLabel`, `customerLabel`, `terminalLabel`, `purpose`, `consumerDataRequest`, `merchantTaxId`, `merchantChannel` |
| `localized`            | no       | `{ language, name, city? }`                                                                                                                                                           |
| `unreservedTemplates`  | no       | `{ tag, guid, fields }` for tags 80 to 99                                                                                                                                             |

## parsePayload(payload, options?)

Returns the named fields plus `objects`, the raw top-level list. It checks structure and CRC, not field rules. Pass `{ verifyChecksum: false }` to inspect a damaged code; never pay from such a result.

## validatePayload(payload)

Never throws for bad payloads. Returns `{ valid, errors, warnings, data? }`.

## withAmount(payload, amount, reference?)

Returns a dynamic copy of a valid code with the amount and optional `billNumber` and `referenceLabel`. All other fields are kept.

## inspectPayload(payload)

Returns every object with its meaning. It skips the checksum and field rules, so it works on invalid codes.

## formatIssueBn(issue)

Like `formatIssue`, with a Bangla explanation.

## bangla-qr/image

- `toSvg(source, { moduleSize, foreground, background, border, ecc })`: SVG string.
- `toDataUrl(source, options)`: PNG `data:` URL.
- `toTerminal(source)`: text for a terminal.
- `toPng(source, { moduleSize, foreground, background })`: PNG bytes.
- `readImage(image, decode?)`: resolves to the same shape as `validatePayload`. Bytes that are not a PNG are rejected unless you pass a decoder.

## Lower-level helpers

- `crc16(text)`: CRC-16/CCITT-FALSE as four uppercase hex characters.
- `encodeTlv(tag, value)` and `decodeTlv(text)`: one level of Tag-Length-Value.
- `formatIssue(issue)`: one readable line for an issue.
- `BanglaQrError`: its `issues` array holds the details.
