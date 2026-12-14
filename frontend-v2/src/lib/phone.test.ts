import { describe, expect, it } from 'vitest'
import { isEasyPin } from '../auth/pin'
import { normalizePhone } from './phone'

describe('normalizePhone', () => {
  it('accepts the ways people type a Kenyan mobile', () => {
    for (const typed of ['0712 345 678', '0712345678', '+254 712 345 678', '254712345678', '712345678', '0112 345 678']) {
      expect(normalizePhone(typed)).toMatch(/^254[17]\d{8}$/)
    }
    expect(normalizePhone('0712 345 678')).toBe('254712345678')
  })

  it('refuses what is not a Kenyan mobile', () => {
    for (const typed of ['', '12345', '0212345678', '07123456789', 'abc']) expect(normalizePhone(typed)).toBeNull()
  })
})

describe('isEasyPin', () => {
  it('flags repeats and the PINs people try first', () => {
    for (const pin of ['0000', '7777', '1234', '2580', '9876']) expect(isEasyPin(pin)).toBe(true)
    for (const pin of ['0417', '5091', '8064']) expect(isEasyPin(pin)).toBe(false)
  })
})
