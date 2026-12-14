import { expect, it } from 'vitest'
import { initialsOf } from './initials'

it('uses letters, not stall numbers', () => {
  expect(initialsOf('Mama Njeri')).toBe('MN')
  expect(initialsOf('BS 60')).toBe('BS')
  expect(initialsOf('aziza')).toBe('AZ')
  expect(initialsOf('60')).toBe('60')
})
