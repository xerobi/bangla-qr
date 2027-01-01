import type { AdditionalData } from './types.ts'

/** Sub-tags of the additional data template (tag 62). */
export const ADDITIONAL_DATA_TAGS: Record<keyof AdditionalData, string> = {
  billNumber: '01',
  mobileNumber: '02',
  storeLabel: '03',
  loyaltyNumber: '04',
  referenceLabel: '05',
  customerLabel: '06',
  terminalLabel: '07',
  purpose: '08',
  consumerDataRequest: '09',
  merchantTaxId: '10',
  merchantChannel: '11',
}

/** ISO 4217 numeric code for Bangladeshi taka. */
export const CURRENCY_BDT = '050'

/** ISO 3166-1 alpha-2 code for Bangladesh. */
export const COUNTRY_BD = 'BD'
