---

## title: Payload format

[Getting started](index.md) · [API](api.md) · [CLI](cli.md) · [Errors](errors.md) · [Format](format.md) · [Releasing](releasing.md)

# Payload format

Bangla QR adopts the EMVCo Merchant-Presented QR Code Specification, as stated in Bangladesh Bank's [Bangla QR guidelines](https://www.bb.org.bd/mediaroom/circulars/psd/jan062021psd01.pdf) (PSD Circular No. 01/2021).

A payload is a chain of objects: two digits of tag, two digits of length, then the value. The length counts characters.

| Tag        | Field                          |
| ---------- | ------------------------------ |
| 00         | Payload format indicator, `01` |
| 01         | `11` static, `12` dynamic      |
| 02 to 51   | Merchant accounts              |
| 52         | Merchant category code         |
| 53         | Currency, `050`                |
| 54         | Amount                         |
| 55 to 57   | Tip or convenience fee         |
| 58         | Country, `BD`                  |
| 59, 60, 61 | Name, city, postal code        |
| 62         | Additional data                |
| 64         | Alternate language             |
| 63         | CRC, always last               |

## What this library does not know

The public guideline does not list scheme GUIDs or merchant account sub-fields. Get them from your acquirer, and test your codes in real payment apps before printing them.
