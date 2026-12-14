export const PIN_LENGTH = 4

// Mirrors the server's list (backend/app/Rules/Pin.php), so people hear "too easy" while
// choosing, not after typing it twice.
const OBVIOUS = new Set([
  '1234', '4321', '2345', '5432', '3456', '6543', '4567', '7654', '5678', '8765', '6789', '9876',
  '0123', '3210', '1212', '2121', '1122', '2580', '0852', '1004', '1010', '6969', '1357', '2468',
])

export function isEasyPin(pin: string): boolean {
  return new Set(pin).size === 1 || OBVIOUS.has(pin)
}
