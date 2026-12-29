// A loft from a cornered shape to a circle, for the tests of hollowing one (BUG-040).
import { measureVolume } from 'replicad'
import type { LoftFeature, SketchEntity, Vec2 } from '../doc/types'
import type { Regenerator } from './regenerate'
import { circle, docOf, line, planeFeature, rect, shellFeature, sketchFeature, sketchOn } from './testutil'

export const START = 'loft/cap:start'
export const END = 'loft/cap:end'

export const polygon = (points: Vec2[]): SketchEntity[] => points.map((p, i) => line(`p${i}`, p, points[(i + 1) % points.length]))

/** A square of 2 x `h` with corners of radius `r`. */
export const roundedSquare = (h: number, r: number): SketchEntity[] =>
  [0, 1, 2, 3].flatMap((i): SketchEntity[] => {
    const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][i]
    const at = (x: number, y: number): Vec2 => [x * c - y * s, x * s + y * c]
    const startAngle = (i * Math.PI) / 2
    return [
      line(`l${i}`, at(h, r - h), at(h, h - r)),
      { id: `a${i}`, type: 'arc', construction: false, center: at(h - r, h - r), radius: r, startAngle, endAngle: startAngle + Math.PI / 2 },
    ]
  })

/** `base` on the ground, a circle (or another outline) above it, a loft between them, and optionally a 2 mm shell. */
export function build(k: Regenerator, base: SketchEntity[], top: number | SketchEntity[], open: string[] | null, thickness = '2', tilt = '0', height = '40') {
  const s1 = sketchFeature('s1', 'XY', base)
  const p = planeFeature('p', { kind: 'originPlane', name: 'XY' }, height, tilt)
  const s2 = sketchOn('s2', { kind: 'constructionPlane', name: 'p' }, typeof top === 'number' ? [circle('c', [0, 0], top)] : top)
  // Region names come from the sketches themselves, so ask the kernel for them.
  k.regenerate(docOf(s1, p, s2), 1)
  const loft: LoftFeature = {
    id: 'loft',
    name: 'Loft 1',
    suppressed: false,
    type: 'loft',
    params: {
      profiles: ['s1', 's2'].map((id) => ({ kind: 'sketchRegion' as const, name: k.getSketch(id)!.regions[0].name })),
      mode: 'new',
      targets: [],
    },
  }
  const res = k.regenerate(docOf(s1, p, s2, loft, ...(open ? [shellFeature('sh', 'loft', open, thickness)] : [])), 2)
  const built = k.getBody('loft')!.built
  return { status: res.statuses.at(-1)!, built, names: [...built.faceNames.values()].sort(), volume: measureVolume(built.shape as never) }
}

export const SQUARE = rect('q', -20, -20, 40, 40)
export const ngon = (n: number, r: number) =>
  polygon(Array.from({ length: n }, (_, i): Vec2 => [r * Math.cos((2 * Math.PI * i) / n + 0.3), r * Math.sin((2 * Math.PI * i) / n + 0.3)]))
