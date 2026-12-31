import { expect, it } from 'vitest'
import { version } from '../package.json'
import { version as baseline } from './patch-base.json'

it('uses the preceding Windows beta as the authenticated patch baseline', () => {
  const match = /^(\d+\.\d+\.\d+)-beta\.(\d+)$/.exec(version)
  if(!match){
    expect(version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(baseline.startsWith(version+'-beta.')).toBe(true)
    return
  }
  expect(baseline).toBe(match![1] + '-beta.' + (Number(match![2]) - 1))
})
