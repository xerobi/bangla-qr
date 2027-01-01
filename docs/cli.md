---

## title: Command line

[Getting started](index.md) · [API](api.md) · [CLI](cli.md) · [Errors](errors.md) · [Format](format.md) · [Releasing](releasing.md)

# Command line

Install with `npm install -g bangla-qr`, or use `npx bangla-qr`. Run it without arguments for a menu.

| Command                                          | What it does                                                  |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `build`                                          | Create a payload; add `-o qr.svg` or `-o qr.png` for an image |
| `parse [payload]`                                | Decode to JSON; `--no-verify` skips the checksum              |
| `validate [payload]`                             | Explain problems; `--json` for scripts                        |
| `image [payload] -o <file>`                      | Draw an existing payload                                      |
| `read <image>`                                   | Read a PNG (`-` for stdin) and validate it                    |
| `amount <taka> [payload]`                        | Make a dynamic code from an existing one                      |
| `inspect [payload]`                              | Show every tag with its meaning                               |
| `crc <text>`                                     | Compute the checksum                                          |
| `tlv encode <tag> <value>` / `tlv decode <data>` | Work with single objects                                      |

`validate`, `parse` and `image` read standard input when the payload is omitted. The exit code is 0 for success, 1 for errors and 130 when you cancel.

`validate --bn` explains problems in Bangla. `build`, `image` and `amount` accept `--terminal`, `--ecc` and `--border`.

## build

Merchant account values below are placeholders.

```bash
bangla-qr build -a '26:com.example.bank,01=M123' --mcc 5411 \
  --name 'Rahim Store' --city Dhaka --amount 150.50 --bill-number INV-1 -o qr.png
```

Run `bangla-qr build -h` for every option. Missing required values are asked for in a terminal; `-i` also asks for the optional amount. `--input merchant.json` takes the same shape as `buildPayload`, and flags override it. A comma cannot appear inside an `--account` value; use `--input` for that.

## read

```bash
bangla-qr read qr.png
bangla-qr read qr.png --json
```

Only PNG files are accepted.
