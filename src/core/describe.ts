/** How to talk about one tag in an error message. */
export interface FieldInfo {
  /** Human name, such as `Merchant name`. */
  label: string
  /** Property of the builder input, when there is one. */
  property?: string
  /** CLI flag, when there is one. */
  flag?: string
  /** A valid value. */
  example?: string
}

const FIELDS: Record<string, FieldInfo> = {
  '00': { label: 'Payload format indicator', example: '01' },
  '01': { label: 'Point of initiation', property: 'pointOfInitiation', flag: '--initiation' },
  '26': { label: 'Merchant account', property: 'merchantAccounts', flag: '--account' },
  '52': {
    label: 'Merchant category code',
    property: 'merchantCategoryCode',
    flag: '--mcc',
    example: '5411',
  },
  '53': { label: 'Currency', example: '050' },
  '54': { label: 'Amount', property: 'amount', flag: '--amount', example: '150.50' },
  '55': { label: 'Tip indicator', property: 'tip', flag: '--tip' },
  '56': { label: 'Fixed fee', property: 'tip.amount', flag: '--tip fixed:10', example: '10' },
  '57': {
    label: 'Fee percentage',
    property: 'tip.percentage',
    flag: '--tip percent:5',
    example: '5',
  },
  '58': { label: 'Country code', example: 'BD' },
  '59': {
    label: 'Merchant name',
    property: 'merchantName',
    flag: '--name',
    example: 'Rahim Store',
  },
  '60': { label: 'Merchant city', property: 'merchantCity', flag: '--city', example: 'Dhaka' },
  '61': { label: 'Postal code', property: 'postalCode', flag: '--postal', example: '1205' },
  '62': { label: 'Additional data', property: 'additionalData' },
  '62.01': { label: 'Bill number', property: 'additionalData.billNumber', flag: '--bill-number' },
  '62.02': {
    label: 'Mobile number',
    property: 'additionalData.mobileNumber',
    flag: '--mobile-number',
  },
  '62.03': { label: 'Store label', property: 'additionalData.storeLabel', flag: '--store-label' },
  '62.04': {
    label: 'Loyalty number',
    property: 'additionalData.loyaltyNumber',
    flag: '--loyalty-number',
  },
  '62.05': {
    label: 'Reference label',
    property: 'additionalData.referenceLabel',
    flag: '--reference-label',
  },
  '62.06': {
    label: 'Customer label',
    property: 'additionalData.customerLabel',
    flag: '--customer-label',
  },
  '62.07': {
    label: 'Terminal label',
    property: 'additionalData.terminalLabel',
    flag: '--terminal-label',
  },
  '62.08': {
    label: 'Purpose of transaction',
    property: 'additionalData.purpose',
    flag: '--purpose',
  },
  '62.09': {
    label: 'Consumer data request',
    property: 'additionalData.consumerDataRequest',
    example: 'ME',
  },
  '62.10': {
    label: 'Merchant tax ID',
    property: 'additionalData.merchantTaxId',
    flag: '--merchant-tax-id',
  },
  '62.11': {
    label: 'Merchant channel',
    property: 'additionalData.merchantChannel',
    example: '111',
  },
  '63': { label: 'CRC' },
  '64': { label: 'Alternate language', property: 'localized' },
  '64.00': {
    label: 'Language preference',
    property: 'localized.language',
    flag: '--lang',
    example: 'bn',
  },
  '64.01': { label: 'Localized merchant name', property: 'localized.name', flag: '--local-name' },
  '64.02': { label: 'Localized merchant city', property: 'localized.city', flag: '--local-city' },
}

/**
 * Looks up the name of a tag path.
 *
 * @param path - Tag path such as `59` or `26.00`.
 * @returns What is known about it, or `undefined` for the whole payload.
 */
export function describeTag(path: string): FieldInfo | undefined {
  if (FIELDS[path]) return FIELDS[path]
  const [tag = '', sub] = path.split('.')
  const id = Number(tag)
  if (id >= 2 && id <= 51) {
    if (sub === undefined) return { ...FIELDS['26'], label: 'Merchant account' }
    return { label: sub === '00' ? 'Merchant account GUID' : 'Merchant account field' }
  }
  if (id >= 80) return { label: sub === '00' ? 'Unreserved template GUID' : 'Unreserved template' }
  return FIELDS[tag]
}
