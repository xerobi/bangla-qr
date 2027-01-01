import type { Issue, IssueCode } from './errors.ts'

/** Bangla explanation of each issue code. */
const BANGLA: Record<IssueCode, string> = {
  EMPTY_PAYLOAD: 'কোনো তথ্য নেই। QR কোডটি আবার স্ক্যান করুন।',
  MALFORMED_TLV: 'কোডের গঠন ভুল অথবা তথ্য অসম্পূর্ণ।',
  DUPLICATE_TAG: 'একই ট্যাগ একাধিকবার আছে।',
  MISSING_FIELD: 'একটি প্রয়োজনীয় তথ্য নেই।',
  INVALID_VALUE: 'একটি তথ্যের ধরন সঠিক নয়।',
  TOO_LONG: 'একটি তথ্য নির্ধারিত দৈর্ঘ্যের চেয়ে বড়।',
  CRC_MISMATCH: 'কোডটি পরিবর্তিত বা নষ্ট হয়েছে। এটি দিয়ে পেমেন্ট করবেন না।',
  WRONG_ORDER: 'তথ্যের ক্রম সঠিক নয়।',
  NOT_BANGLADESH: 'মুদ্রা বা দেশ বাংলাদেশের নয়।',
  SUSPICIOUS: 'অস্বাভাবিক, তবে কোডটি বৈধ।',
  NO_QR_CODE: 'ছবিতে কোনো QR কোড পাওয়া যায়নি।',
}

/**
 * Turns an issue into one Bangla line. Only the explanation is translated.
 *
 * @param item - The issue to format.
 * @returns For example `[59] ...` with a Bangla explanation.
 */
export function formatIssueBn(item: Issue): string {
  return `${item.path ? `[${item.path}] ` : ''}${BANGLA[item.code]}`
}
