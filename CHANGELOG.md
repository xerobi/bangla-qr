# Changelog

## Unreleased

### Added

- `withAmount`, `inspectPayload`, `formatIssueBn`, `toDataUrl`, `toTerminal`
- Unreserved templates (tags 80 to 99)
- Image `ecc` and `border` options
- CLI: `amount`, `inspect`, `validate --bn`, `--terminal`

### Fixed

- Builds remove old files from `dist`
- The CLI entry is declared as having side effects
- A failed release restores the version
- The whitespace hook no longer opens a pager
