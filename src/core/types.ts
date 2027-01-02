/** Two-digit merchant account tag reserved for payment networks (EMVCo IDs 02 to 25). */
export interface PrimitiveMerchantAccount {
  /** Tag from `"02"` to `"25"`. */
  tag: string
  /** Merchant identifier assigned by the payment network. */
  value: string
}

/** Merchant account template (EMVCo IDs 26 to 51). */
export interface TemplateMerchantAccount {
  /** Tag from `"26"` to `"51"`. */
  tag: string
  /** Globally unique identifier of the scheme (sub-tag `00`), issued by your acquirer. */
  guid: string
  /** Scheme-specific sub-fields, keyed by two-digit sub-tag (`"01"` to `"99"`). */
  fields?: Record<string, string>
}

/** A merchant account entry in either form. */
export type MerchantAccount = PrimitiveMerchantAccount | TemplateMerchantAccount

/** How the customer is asked for a tip or convenience fee (tags 55 to 57). */
export type Tip =
  | { type: 'prompt' }
  | { type: 'fixed'; amount: string | number }
  | { type: 'percentage'; percentage: string | number }

/** Additional data template (tag 62). */
export interface AdditionalData {
  /** Sub-tag 01. */
  billNumber?: string
  /** Sub-tag 02. */
  mobileNumber?: string
  /** Sub-tag 03. */
  storeLabel?: string
  /** Sub-tag 04. */
  loyaltyNumber?: string
  /** Sub-tag 05. */
  referenceLabel?: string
  /** Sub-tag 06. */
  customerLabel?: string
  /** Sub-tag 07. */
  terminalLabel?: string
  /** Sub-tag 08. */
  purpose?: string
  /** Sub-tag 09: any of `A` (address), `M` (mobile), `E` (email). */
  consumerDataRequest?: string
  /** Sub-tag 10. */
  merchantTaxId?: string
  /** Sub-tag 11: three characters. */
  merchantChannel?: string
}

/** Merchant information in an alternate language such as Bangla (tag 64). */
export interface LocalizedMerchant {
  /** Two-letter ISO 639 code, for example `"bn"`. */
  language: string
  /** Merchant name in that language. */
  name: string
  /** Merchant city in that language. */
  city?: string
}

/** Unreserved template (tags 80 to 99) for scheme or merchant specific data. */
export interface UnreservedTemplate {
  /** Tag from `"80"` to `"99"`. */
  tag: string
  /** Identifier of whoever defines the fields (sub-tag `00`). */
  guid: string
  /** Sub-fields keyed by two-digit sub-tag. */
  fields?: Record<string, string>
}

/** Input accepted by {@link buildPayload}. Currency (BDT) and country (BD) are set for you. */
export interface BuildInput {
  /** At least one merchant account. */
  merchantAccounts: MerchantAccount[]
  /** Four-digit ISO 18245 merchant category code. */
  merchantCategoryCode: string
  /** Up to 25 printable ASCII characters. */
  merchantName: string
  /** Up to 15 printable ASCII characters. */
  merchantCity: string
  /** Up to 10 characters. */
  postalCode?: string
  /** Amount in taka, greater than zero with at most two decimal places. */
  amount?: string | number
  /** Defaults to `"dynamic"` when `amount` is set, otherwise `"static"`. */
  pointOfInitiation?: 'static' | 'dynamic' | 'omit'
  /** Tip or convenience fee behaviour. */
  tip?: Tip
  /** Bill number, reference label and similar values. */
  additionalData?: AdditionalData
  /** Name and city in an alternate language. */
  localized?: LocalizedMerchant
  /** Templates with tags 80 to 99. */
  unreservedTemplates?: UnreservedTemplate[]
  /** Tag 62 sub-tags without a named property, such as 50 to 99. */
  additionalDataExtra?: Record<string, string>
  /** Tag 64 sub-tags other than 00 to 02. */
  localizedExtra?: Record<string, string>
  /** Reserved top-level objects, tags 65 to 79. */
  reservedObjects?: TlvObject[]
}

/** One decoded Tag-Length-Value object. */
export interface TlvObject {
  /** Two-digit tag. */
  tag: string
  /** Raw value. */
  value: string
}

/** Decoded Bangla QR payload. Fields absent from the code are `undefined`. */
export interface BanglaQrData {
  payloadFormatIndicator?: string
  pointOfInitiation?: 'static' | 'dynamic'
  merchantAccounts: MerchantAccount[]
  merchantCategoryCode?: string
  /** ISO 4217 numeric code; `"050"` is BDT. */
  currency?: string
  /** Kept as a string to avoid floating point rounding. */
  amount?: string
  tip?: Tip
  countryCode?: string
  merchantName?: string
  merchantCity?: string
  postalCode?: string
  additionalData?: AdditionalData
  localized?: LocalizedMerchant
  crc?: string
  /** Templates with tags 80 to 99. */
  unreservedTemplates: UnreservedTemplate[]
  /** Tag 62 sub-tags without a named property. */
  additionalDataExtra?: Record<string, string>
  /** Tag 64 sub-tags other than 00 to 02. */
  localizedExtra?: Record<string, string>
  /** Reserved top-level objects, tags 65 to 79. */
  reservedObjects: TlvObject[]
  /** Every top-level object in order, including ones this library does not name. */
  objects: TlvObject[]
}
