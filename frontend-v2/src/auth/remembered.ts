/**
 * The last person who signed in on this device, so the sign-in screen can say "Welcome back,
 * Amina" and go straight to the PIN pad. Only the name and phone number are kept; never the PIN.
 */
const KEY = 'trendy.lastUser'

export interface RememberedUser {
  name: string
  phone: string
}

export function rememberedUser(): RememberedUser | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null') as RememberedUser | null
    return value && typeof value.name === 'string' && typeof value.phone === 'string' ? value : null
  } catch {
    return null
  }
}

export function rememberUser(user: RememberedUser): void {
  localStorage.setItem(KEY, JSON.stringify({ name: user.name, phone: user.phone }))
}

export function forgetRememberedUser(): void {
  localStorage.removeItem(KEY)
}
