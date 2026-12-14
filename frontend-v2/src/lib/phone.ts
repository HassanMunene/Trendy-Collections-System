/**
 * Kenyan mobile numbers, typed as 0712 345 678, +254712345678 or 712345678. Mirrors
 * backend/app/Support/Phone.php: stored and sent as 254712345678.
 */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D+/g, '')
  let m = /^0([17]\d{8})$/.exec(digits)
  if (m) return '254' + m[1]
  m = /^([17]\d{8})$/.exec(digits)
  if (m) return '254' + m[1]
  if (/^254[17]\d{8}$/.test(digits)) return digits
  return null
}

export function isKenyanMobile(input: string): boolean {
  return normalizePhone(input) !== null
}
