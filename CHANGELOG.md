# Changelog

## Unreleased

### Added

- Logo and shape styling for images, and `pngLogo`
- `toBuildInput`, so parsed JSON converts back without loss
- CLI `batch` for CSV files
- `categoryName`; `inspect` explains coded values
- Documentation playground

### Changed

- Errors name the field and say how to fix it

### Removed

- `formatIssueBn` and `validate --bn`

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
