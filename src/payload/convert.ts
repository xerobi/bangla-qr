import { BanglaQrError, issue } from '../core/errors.ts'
import { COUNTRY_BD, CURRENCY_BDT } from '../core/fields.ts'
import type { BanglaQrData, BuildInput } from '../core/types.ts'

/**
 * Converts parsed data, for example JSON saved from {@link parsePayload}, back into
 * builder input. No object is lost. The builder writes objects in tag order, so a code
 * that used another order comes out reordered with a new CRC.
 *
 * @param data - Parsed data. Edit the named properties, not `objects` or `crc`.
 * @returns Input for {@link buildPayload}.
 * @throws {@link BanglaQrError} If the data is not for BDT in Bangladesh.
 */
export function toBuildInput(data: BanglaQrData): BuildInput {
  if (data.currency !== CURRENCY_BDT || data.countryCode !== COUNTRY_BD) {
    throw new BanglaQrError([
      issue(
        'NOT_BANGLADESH',
        '',
        'The data is not BDT in Bangladesh.',
        'Only 050 and BD are built.',
      ),
    ])
  }
  const input = {
    pointOfInitiation: data.pointOfInitiation ?? 'omit',
    merchantAccounts: data.merchantAccounts,
    merchantCategoryCode: data.merchantCategoryCode,
    merchantName: data.merchantName,
    merchantCity: data.merchantCity,
    postalCode: data.postalCode,
    amount: data.amount,
    tip: data.tip,
    additionalData: data.additionalData,
    additionalDataExtra: data.additionalDataExtra,
    localized: data.localized,
    localizedExtra: data.localizedExtra,
    unreservedTemplates: data.unreservedTemplates,
    reservedObjects: data.reservedObjects,
  }
  // Missing required values stay undefined so that the builder reports them by name.
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  ) as unknown as BuildInput
}
