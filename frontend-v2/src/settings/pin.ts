import { PIN_LENGTH } from '../auth/pin'

/** The checks the server makes, said before sending. */
export function pinProblem(pin: string, isEasy: (p: string) => boolean): string | undefined {
  if (pin.length !== PIN_LENGTH) return `Enter ${PIN_LENGTH} digits.`
  if (isEasy(pin)) return 'Too easy to guess. Avoid 1234, 0000 and the like.'
  return undefined
}
