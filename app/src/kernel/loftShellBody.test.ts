// BUG-040: hollowing a loft between a cornered shape and a circle. Slow: OpenCascade's own ways are tried first.
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { build, END, ngon, SQUARE, START } from './loftShellFixture'
import { isValid } from './modify'
import { Regenerator } from './regenerate'
import { ready } from './testutil'

const SLOW = 180_000
let k: Regenerator
beforeAll(async () => {
  await ready()
}, SLOW)
beforeEach(() => {
  k = new Regenerator()
})
afterEach(() => k.dispose())

describe('BUG-040: shell on a loft from a cornered shape to a circle', () => {
  it('hollows a square-to-round loft open at both ends', () => {
    const { status, built, names, volume } = build(k, SQUARE, 12, [START, END])
    expect(status).toMatchObject({ ok: true })
    expect(isValid(built.shape)).toBe(true)
    // 8960.16 is where it settles at finer resolutions; the volume OpenCascade reports for the cut solid varies by 0.02%.
    expect(Math.abs(volume / 8960.16 - 1)).toBeLessThan(0.0005)
    const outer = [0, 1, 2, 3, 4].map((i) => `loft/face:${i}`)
    // The outside keeps its names, the inside and the rims are named as every shell names them.
    expect(names).toEqual([...outer, ...outer.map((n) => `sh/inner/${n}`), `sh/rim/${END}`, `sh/rim/${START}`].sort())
  }, SLOW)

  it('hollows a hexagon-to-round loft open at one end', () => {
    const { status, built, names } = build(k, ngon(6, 20), 12, [END])
    expect(status).toMatchObject({ ok: true })
    expect(isValid(built.shape)).toBe(true)
    expect(names).toContain(`sh/inner/${START}`)
  }, SLOW)

  it('still reports a wall that is too thick, and keeps the loft', () => {
    const { status, volume } = build(k, SQUARE, 12, [START, END], '11')
    expect(status.ok).toBe(false)
    expect(volume).toBeCloseTo(38889.2, 0)
  }, SLOW)
})
