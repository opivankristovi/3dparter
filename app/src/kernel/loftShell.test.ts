// BUG-040: the inside of a loft between a cornered shape and a circle.
import { makeVertex, measureDistanceBetween, type Face } from 'replicad'
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { Vec2 } from '../doc/types'
import { loftInside } from './loftShell'
import { build, END, ngon, polygon, roundedSquare, SQUARE, START } from './loftShellFixture'
import { isValid } from './modify'
import { Regenerator } from './regenerate'
import { ready, rect } from './testutil'

const SLOW = 180_000
let k: Regenerator
beforeAll(async () => {
  await ready()
}, SLOW)
beforeEach(() => {
  k = new Regenerator()
})
afterEach(() => k.dispose())

/** Smallest and largest distance from the curved faces of `inner` to the sides of the loft. */
function wallRange(built: { shape: { faces: Face[] }; faceNames: Map<number, string> }, inner: Face[]): [number, number] {
  const sides = built.shape.faces.filter((f) => built.faceNames.get(f.hashCode)!.startsWith('loft/face:'))
  let low = Infinity
  let high = 0
  for (const f of inner) {
    // Away from the ends, where the nearest point of the outside is on a side.
    for (const v of [0.15, 0.4, 0.7, 0.85]) {
      for (const u of [0.02, 0.35, 0.6, 0.98]) {
        const vertex = makeVertex(f.pointOnSurface(u, v).toTuple())
        const d = Math.min(...sides.map((s) => measureDistanceBetween(vertex, s)))
        low = Math.min(low, d)
        high = Math.max(high, d)
      }
    }
  }
  return [low, high]
}

describe('the inside of a loft from a cornered shape to a circle', () => {
  it.each([
    { name: 'square', base: SQUARE, r: 12 },
    { name: 'rectangle', base: rect('q', -30, -15, 60, 30), r: 12 },
    { name: 'triangle', base: ngon(3, 24), r: 8 },
    { name: 'hexagon', base: ngon(6, 20), r: 12 },
    { name: 'widening square', base: rect('q', -12, -12, 24, 24), r: 20 },
    { name: 'off-centre square', base: rect('q', -15, -20, 40, 40), r: 12 },
    { name: 'tilted end', base: SQUARE, r: 12, tilt: '15' },
  ])('leaves an even wall: $name', ({ base, r, tilt }) => {
    const { built } = build(k, base, r, null, '2', tilt)
    for (const open of [[], [START], [START, END]]) {
      const faces = built.shape.faces.filter((f) => open.includes(built.faceNames.get(f.hashCode)!))
      const inside = loftInside('sh', built, faces, 2)!
      expect(inside).not.toBeNull()
      expect(isValid(inside.shape)).toBe(true)
      const [low, high] = wallRange(built, inside.shape.faces.filter((f) => f.geomType !== 'PLANE') as Face[])
      expect(low).toBeGreaterThan(1.99)
      expect(high).toBeLessThan(2.01)
      inside.shape.delete()
    }
  }, SLOW)

  it('keeps the wall even where the loft tapers strongly', () => {
    const { built } = build(k, rect('q', -150, -150, 300, 300), 5, null, '2', '0', '200')
    for (const open of [[], [START], [END], [START, END]]) {
      const faces = built.shape.faces.filter((f) => open.includes(built.faceNames.get(f.hashCode)!))
      const inside = loftInside('sh', built, faces, 2)!
      expect(inside).not.toBeNull()
      const [low, high] = wallRange(built, inside.shape.faces.filter((f) => f.geomType !== 'PLANE') as Face[])
      expect(low).toBeGreaterThan(1.98)
      expect(high).toBeLessThan(2.02)
      inside.shape.delete()
    }
  }, SLOW)

  it('keeps the wall right up to an open rim, also where the inside could not go on past it', () => {
    const u = polygon([[-20, -20], [20, -20], [20, 20], [8, 20], [8, -6], [-8, -6], [-8, 20], [-20, 20]])
    for (const [r, t] of [[20, 2], [19, 1.8], [15, 2], [20, 2.5]]) {
      const { built } = build(k, u, r, null)
      const caps = built.shape.faces.filter((f) => built.faceNames.get(f.hashCode)!.includes('/cap:'))
      const sides = built.shape.faces.filter((f) => built.faceNames.get(f.hashCode)!.includes('/face:'))
      const inside = loftInside('sh', built, caps, t)
      expect(inside, `r ${r}, ${t} mm`).not.toBeNull()
      for (const f of inside!.shape.faces) {
        if (f.geomType === 'PLANE') continue
        for (const v of [0.96, 0.975, 0.985, 0.995]) {
          for (const u of [0.02, 0.3, 0.7, 0.98]) {
            const vertex = makeVertex(f.pointOnSurface(u, v).toTuple())
            expect(Math.min(...sides.map((s) => measureDistanceBetween(vertex, s)))).toBeGreaterThan(t * 0.994)
          }
        }
      }
      inside!.shape.delete()
    }
  }, SLOW)

  it('has no odd thicknesses that fail between ones that work', () => {
    const { built } = build(k, roundedSquare(20, 3), 12, null)
    const caps = built.shape.faces.filter((f) => built.faceNames.get(f.hashCode)!.includes('/cap:'))
    for (const open of [[], caps]) {
      for (const t of [1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2]) {
        const inside = loftInside('sh', built, open, t)
        expect(inside, `${t} mm, ${open.length} ends open`).not.toBeNull()
        inside!.shape.delete()
      }
    }
  }, SLOW)

  it('gives up when inner corners cross each other halfway up', () => {
    // Two notches that pass each other: there the wall would be 0.34 mm instead of 2.
    const notched = (d: number, turn: number, e: number, gap = 7.5) => {
      const w = gap / 2
      const points: Vec2[] = [[-90, -60 - w], [-d - 20, -60 - w], [-d, -w], [-d + 20, -60 - w], [90, -60 - w], [90 + e, 0], [90, 60 + w], [d + 20, 60 + w], [d, w], [d - 20, 60 + w], [-90, 60 + w]]
      return polygon(points.map(([x, y]): Vec2 => [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)]))
    }
    const { built } = build(k, notched(8, 0, 20), notched(-8, 0.05, 0), null)
    const caps = built.shape.faces.filter((f) => built.faceNames.get(f.hashCode)!.includes('/cap:'))
    expect(caps).toHaveLength(2)
    expect(loftInside('sh', built, caps, 2)).toBeNull()
    // Here each inner wall keeps its distance to the outside, but the two run through each other.
    expect(loftInside('sh', built, caps, 1.5)).toBeNull()
    // With room to spare the same outline works, so it is the wall that was refused.
    const inside = loftInside('sh', built, caps, 0.5)
    expect(inside).not.toBeNull()
    inside!.shape.delete()
    // A brief touch: the corners reach 5.07 mm in, and the middle is at 5 mm.
    const { built: wider } = build(k, notched(8, 0, 20, 10), notched(-8, 0.05, 0, 10), null)
    for (const open of [[], [START], [END], [START, END]]) {
      expect(loftInside('sh', wider, wider.shape.faces.filter((f) => open.includes(wider.faceNames.get(f.hashCode)!)), 1.5)).toBeNull()
    }
  }, SLOW)

  it('gives up when no even wall fits', () => {
    const { built } = build(k, SQUARE, 12, null)
    expect(loftInside('sh', built, [], 14)).toBeNull()
  }, SLOW)

  it('gives up on anything but a plain loft between two flat ends', () => {
    const { built } = build(k, SQUARE, 12, null)
    const side = built.shape.faces.find((f) => built.faceNames.get(f.hashCode) === 'loft/face:0')!
    expect(loftInside('sh', built, [side], 2)).toBeNull()
  }, SLOW)
})
