// Hollowing a loft between two outlines, for the ones OpenCascade's own offset cannot do (BUG-040).
//
// Such a loft is made of straight rulings: every side runs from a curve on one end to a curve on the other. Where a
// cornered outline meets a round one, neighbouring sides become tangent at the round end, and OpenCascade's offset
// then fails or hands the solid back unchanged. The inner wall is simple to work out directly, though: every point
// of a side moved inwards by the thickness, and neighbouring sides trimmed (or stretched) to where they meet.
//
// The inside is measured at a few planes between the two ends, lofted into one solid, and cut out of the body. At an
// open end it runs on a little past the end, along the slope of the sides, so the wall keeps its thickness up to the rim.
import { assembleWire, cast, getOC, type AnyShape, type Edge, type Face } from 'replicad'
import type { Vec3 } from '../doc/types'
import { Scope, type BuiltBody } from './build'

/** Numbers of planes at which the inside is measured: more only when fewer do not give an even wall. */
const LEVELS = [9, 17, 33, 65]
/** Points per side on each of those planes. */
const SAMPLES = 24
/** An open end is overshot by this part of the thickness: just enough for a clean cut, as the sides may not go on much further. */
const OVERSHOOT = 0.02
/** Allowed error of the wall: this many mm, or this part of the thickness if that is more. */
const WALL_TOL = 0.005

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]]
const sub = (a: Vec3, b: Vec3): Vec3 => add(a, b, -1)
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
const unit = (a: Vec3): Vec3 => {
  const l = len(a)
  if (l < 1e-12) throw new Error('degenerate')
  return [a[0] / l, a[1] / l, a[2] / l]
}

interface Plane {
  point: Vec3
  /** Unit normal, pointing into the body. */
  normal: Vec3
}

/** The ruling of a side at `s`: its two ends, and how they move along the side. */
interface Ruling {
  a: Vec3
  b: Vec3
  da: Vec3
  db: Vec3
}

/** A side of the loft; `at` runs over 0..1 and carries on straight outside it. */
interface Side {
  face: Face
  name: string | undefined
  at(s: number): Ruling
}

interface RuledLoft {
  start: { face: Face; plane: Plane }
  end: { face: Face; plane: Plane }
  /** In order around the loft, each starting where the one before stops. */
  sides: Side[]
}

type XYZ = { X(): number; Y(): number; Z(): number; delete(): void }
const read = (p: XYZ): Vec3 => {
  const v: Vec3 = [p.X(), p.Y(), p.Z()]
  p.delete()
  return v
}

type Curve = { EvalD0(u: number): XYZ; EvalDN(u: number, n: number): XYZ; delete(): void }

/** `face` as a side that runs from the `start` plane to the `end` plane, or null if it is anything else. */
function readSide(face: Face, name: string | undefined, start: Plane, end: Plane, tol: number, scope: Scope): Side | null {
  if (face.geomType !== 'BSPLINE_SURFACE') return null
  const oc = getOC()
  const surface = scope.track(oc.BRep_Tool.Surface(face.wrapped)) as unknown as {
    VDegree(): number
    NbVPoles(): number
    IsURational(): boolean
    IsVRational(): boolean
    Bounds(a: number, b: number, c: number, d: number): { U1: number; U2: number; V1: number; V2: number }
    VIso(v: number): Curve & { delete(): void }
    delete(): void
  }
  if (surface.VDegree() !== 1 || surface.NbVPoles() !== 2 || surface.IsVRational() || surface.IsURational()) return null
  const { U1, U2, V1, V2 } = surface.Bounds(0, 0, 0, 0)
  let low = scope.track(surface.VIso(V1))
  let high = scope.track(surface.VIso(V2))
  const on = (c: Curve, p: Plane) => [0, 0.37, 1].every((s) => Math.abs(dot(sub(read(c.EvalD0(U1 + s * (U2 - U1))), p.point), p.normal)) < tol)
  if (!on(low, start) || !on(high, end)) {
    ;[low, high] = [high, low]
    if (!on(low, start) || !on(high, end)) return null
  }
  const span = U2 - U1
  const cache = new Map<number, Ruling>()
  const inside = (s: number): Ruling => {
    let r = cache.get(s)
    if (!r) {
      const u = U1 + s * span
      const scaled = (v: Vec3): Vec3 => [v[0] * span, v[1] * span, v[2] * span]
      r = { a: read(low.EvalD0(u)), b: read(high.EvalD0(u)), da: scaled(read(low.EvalDN(u, 1))), db: scaled(read(high.EvalDN(u, 1))) }
      cache.set(s, r)
    }
    return r
  }
  const at = (s: number): Ruling => {
    if (s >= 0 && s <= 1) return inside(s)
    const edge = s < 0 ? 0 : 1
    const r = inside(edge)
    return { ...r, a: add(r.a, r.da, s - edge), b: add(r.b, r.db, s - edge) }
  }
  // The face has to be the whole surface, not a piece something else left over.
  const corners = [at(0).a, at(0).b, at(1).a, at(1).b]
  const edges = face.edges.map((e) => scope.track(e))
  if (edges.length !== 4) return null
  for (const e of edges) {
    const p = read(scope.track(e.startPoint).wrapped as unknown as XYZ)
    if (!corners.some((c) => len(sub(c, p)) < tol)) return null
  }
  return { face, name, at }
}

function reversed(side: Side): Side {
  const neg = (v: Vec3): Vec3 => [-v[0], -v[1], -v[2]]
  return {
    ...side,
    at: (s) => {
      const r = side.at(1 - s)
      return { a: r.a, b: r.b, da: neg(r.da), db: neg(r.db) }
    },
  }
}

/** Recognises an untouched loft between two flat ends from its geometry alone, or returns null. */
function readLoft(body: BuiltBody, scope: Scope): RuledLoft | null {
  const faces = body.shape.faces.map((f) => scope.track(f) as Face)
  const flat = faces.filter((f) => f.geomType === 'PLANE')
  if (flat.length !== 2 || faces.length < 3) return null
  const bb = scope.track(body.shape.boundingBox)
  const tol = 1e-6 * Math.max(1, len(sub(bb.bounds[1] as Vec3, bb.bounds[0] as Vec3))) + 1e-6
  const planeOf = (f: Face): Plane => {
    const [x, y, z] = scope.track(f.normalAt()).toTuple()
    return { point: scope.track(f.center).toTuple(), normal: [-x, -y, -z] }
  }
  const start = { face: flat[0], plane: planeOf(flat[0]) }
  const end = { face: flat[1], plane: planeOf(flat[1]) }

  const rest: Side[] = []
  for (const f of faces) {
    if (f === flat[0] || f === flat[1]) continue
    const side = readSide(f, body.faceNames.get(f.hashCode), start.plane, end.plane, tol, scope)
    if (!side) return null
    rest.push(side)
  }
  const sides = [rest.shift()!]
  const same = (p: Vec3, q: Vec3) => len(sub(p, q)) < 10 * tol
  while (rest.length > 0) {
    const last = sides[sides.length - 1].at(1)
    const i = rest.findIndex((s) => [0, 1].some((k) => same(s.at(k).a, last.a) && same(s.at(k).b, last.b)))
    if (i < 0) return null
    const [next] = rest.splice(i, 1)
    sides.push(same(next.at(0).a, last.a) && same(next.at(0).b, last.b) ? next : reversed(next))
  }
  const first = sides[0].at(0)
  const last = sides[sides.length - 1].at(1)
  if (sides.length < 2 || !same(first.a, last.a) || !same(first.b, last.b)) return null
  return { start, end, sides }
}

/** The outline of the inside on one plane: per side the points along it, sharing their end points. */
function innerOutline(loft: RuledLoft, thickness: number, turn: 1 | -1, height: (p: Vec3) => number, normal: Vec3, guess: number): Vec3[][] {
  /** The point of the inner wall above `s` on this plane. */
  const wall = (side: Side, s: number): Vec3 => {
    const { a, b, da, db } = side.at(s)
    const ruling = sub(b, a)
    const point = (v: number): Vec3 => {
      const along = add(da, sub(db, da), v)
      return add(add(a, ruling, v), unit(cross(ruling, along)), turn * thickness)
    }
    let v0 = guess
    let v1 = guess + 0.01
    let f0 = height(point(v0))
    for (let i = 0; i < 30; i++) {
      const p = point(v1)
      const f1 = height(p)
      if (Math.abs(f1) < 1e-10) return p
      if (f1 === f0) break
      const v2 = v1 - (f1 * (v1 - v0)) / (f1 - f0)
      v0 = v1
      f0 = f1
      v1 = v2
    }
    throw new Error('no inner wall here')
  }

  const e1 = unit(cross(normal, Math.abs(normal[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]))
  const e2 = cross(normal, e1)
  /** Where the inner walls of two neighbours meet. */
  const corner = (one: Side, two: Side): { s1: number; s2: number; point: Vec3 } => {
    let s1 = 1
    let s2 = 0
    for (let i = 0; i < 40; i++) {
      const p = wall(one, s1)
      const q = wall(two, s2)
      const gap = sub(q, p)
      if (len(gap) < 1e-8) return { s1, s2, point: p }
      const h = 1e-5
      const d1 = sub(wall(one, s1 + h), p)
      const d2 = sub(wall(two, s2 + h), q)
      const [a, b, c, d] = [dot(d1, e1) / h, -dot(d2, e1) / h, dot(d1, e2) / h, -dot(d2, e2) / h]
      const det = a * d - b * c
      const [gx, gy] = [dot(gap, e1), dot(gap, e2)]
      if (Math.abs(det) < 1e-7 * len(d1) * len(d2) / (h * h)) {
        // The walls run into each other smoothly.
        if (len(gap) < 1e-5) return { s1, s2, point: add(p, gap, 0.5) }
        break
      }
      s1 += (gx * d - b * gy) / det
      s2 += (a * gy - c * gx) / det
      if (!(s1 > 0 && s1 < 1.5 && s2 > -0.5 && s2 < 1)) break
    }
    throw new Error('the inner walls do not meet')
  }

  const { sides } = loft
  const corners = sides.map((s, i) => corner(sides[(i + sides.length - 1) % sides.length], s))
  return sides.map((side, i) => {
    const from = corners[i]
    const to = corners[(i + 1) % sides.length]
    if (to.s1 - from.s2 < 1e-3) throw new Error('a side has no inner wall left')
    const points: Vec3[] = [from.point]
    for (let k = 1; k < SAMPLES; k++) points.push(wall(side, from.s2 + ((to.s1 - from.s2) * k) / SAMPLES))
    points.push(to.point)
    // Where the outline curves tighter than the wall is thick, the inner wall folds back on itself.
    for (let k = 1; k < points.length; k++) {
      const { da, db } = side.at(from.s2 + ((to.s1 - from.s2) * (k - 0.5)) / SAMPLES)
      if (dot(sub(points[k], points[k - 1]), add(da, sub(db, da), guess)) <= 0) throw new Error('the inner wall folds')
    }
    return points
  })
}

/** Which way round the sides run, seen along the inward normal of the start: 1 is counter-clockwise. */
function turnOf(loft: RuledLoft): 1 | -1 {
  const { point, normal } = loft.start.plane
  let area = 0
  for (const side of loft.sides) {
    for (let k = 0; k < SAMPLES; k++) area += dot(cross(sub(side.at(k / SAMPLES).a, point), sub(side.at((k + 1) / SAMPLES).a, point)), normal)
  }
  return area > 0 ? 1 : -1
}

/** Rulings per unit of `s` in a `Rulings` table. */
const STEPS = 48
/** A table covers `s` from -MARGIN to 1 + MARGIN, as far as `innerOutline` may stretch a side. */
const MARGIN = 0.5

/** A side as a table of rulings, to measure distances to without the engine (its distance tool is slow and leaks). */
class Rulings {
  private readonly table: Ruling[] = []
  private readonly min: Vec3 = [Infinity, Infinity, Infinity]
  private readonly max: Vec3 = [-Infinity, -Infinity, -Infinity]
  private readonly first = MARGIN * STEPS

  constructor(side: Side) {
    for (let i = 0; i <= (1 + 2 * MARGIN) * STEPS; i++) {
      const r = side.at(i / STEPS - MARGIN)
      this.table.push(r)
      if (i < this.first || i > this.first + STEPS) continue
      for (let k = 0; k < 3; k++) {
        this.min[k] = Math.min(this.min[k], r.a[k], r.b[k])
        this.max[k] = Math.max(this.max[k], r.a[k], r.b[k])
      }
    }
  }

  /** Whether `p` is certainly at least `d` away from the side itself. */
  clear(p: Vec3, d: number): boolean {
    let sum = 0
    for (let k = 0; k < 3; k++) sum += Math.max(this.min[k] - p[k], p[k] - this.max[k], 0) ** 2
    return sum >= d * d
  }

  /** Distance from `p` to the side, or to the side carried on past its edges and by `reach` past its ends. */
  distance(p: Vec3, reach = 0): number {
    const from = reach > 0 ? 0 : this.first
    const to = reach > 0 ? this.table.length - 1 : this.first + STEPS
    const d: number[] = []
    for (let i = from; i <= to; i++) d.push(toSegment(p, this.table[i].a, this.table[i].b, reach))
    let best = Math.min(...d)
    const coarse = best
    for (let i = 0; i < d.length; i++) {
      // Refine at every dip that may turn out to be the lowest.
      if (d[i] > (d[i - 1] ?? Infinity) || d[i] > (d[i + 1] ?? Infinity) || d[i] > 2 * coarse) continue
      let low = Math.max(from, from + i - 1)
      let high = Math.min(to, from + i + 1)
      for (let n = 0; n < 24; n++) {
        const m1 = low + (high - low) * 0.382
        const m2 = low + (high - low) * 0.618
        const [d1, d2] = [this.toRuling(p, m1, reach), this.toRuling(p, m2, reach)]
        best = Math.min(best, d1, d2)
        if (d1 < d2) high = m2
        else low = m1
      }
    }
    return best
  }

  /** Distance to the ruling at the fractional index `x`, blended smoothly from its neighbours in the table. */
  private toRuling(p: Vec3, x: number, reach: number): number {
    const i = Math.min(Math.floor(x), this.table.length - 2)
    const t = x - i
    const [q, r] = [this.table[i], this.table[i + 1]]
    const h1 = t * t * (3 - 2 * t)
    const h2 = (t * (1 - t) * (1 - t)) / STEPS
    const h3 = (-t * t * (1 - t)) / STEPS
    const mix = (a: Vec3, b: Vec3, da: Vec3, db: Vec3): Vec3 => add(add(add(a, sub(b, a), h1), da, h2), db, h3)
    return toSegment(p, mix(q.a, r.a, q.da, r.da), mix(q.b, r.b, q.db, r.db), reach)
  }
}

/** Distance from `p` to the segment `a`-`b`, made longer by `reach` at both ends. */
function toSegment(p: Vec3, a: Vec3, b: Vec3, reach: number): number {
  const [x, y, z] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const l2 = x * x + y * y + z * z
  const more = reach / Math.sqrt(l2)
  const t = Math.min(1 + more, Math.max(-more, ((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / l2))
  return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y, p[2] - a[2] - t * z)
}

/**
 * A smooth edge through `points`. Every edge gets the same knots: with an approximation they differ a little from
 * plane to plane, and OpenCascade then cannot always join the planes into one solid.
 */
function curveThrough(points: Vec3[], scope: Scope): Edge {
  const oc = getOC()
  const array = scope.track(new oc.NCollection_Array1_gp_Pnt(1, points.length))
  const parameters = scope.track(new oc.NCollection_Array1_double(1, points.length))
  points.forEach((p, i) => {
    array.SetValue(i + 1, scope.track(new oc.gp_Pnt(p[0], p[1], p[2])))
    parameters.SetValue(i + 1, i / (points.length - 1))
  })
  const sharedArray = scope.track(new oc.NCollection_HArray1_gp_Pnt(array))
  const sharedParameters = scope.track(new oc.NCollection_HArray1_double(parameters))
  const interpolate = scope.track(new oc.GeomAPI_Interpolate(sharedArray, sharedParameters, false, 1e-9))
  interpolate.Perform()
  if (!interpolate.IsDone()) throw new Error('no curve through these points')
  const maker = scope.track(new oc.BRepBuilderAPI_MakeEdge(scope.track(interpolate.Curve())))
  return cast(maker.Edge()) as Edge
}

const girth = (outline: Vec3[][]) => outline.flat().reduce((sum, p, i, all) => sum + len(sub(p, all[(i + 1) % all.length])), 0)

/** Whether the closed outline through `points` (all in the plane across `normal`, or nearly) runs through itself. */
function crossesItself(points: Vec3[], normal: Vec3): boolean {
  // Look along the main direction of the normal: that keeps every crossing.
  const drop = [0, 1, 2].reduce((m, k) => (Math.abs(normal[k]) > Math.abs(normal[m]) ? k : m), 0)
  const [kx, ky] = [(drop + 1) % 3, (drop + 2) % 3]
  const n = points.length
  const segments = points.map((p, i) => {
    const q = points[(i + 1) % n]
    return { i, ax: p[kx], ay: p[ky], bx: q[kx], by: q[ky], low: Math.min(p[kx], q[kx]), high: Math.max(p[kx], q[kx]) }
  })
  segments.sort((a, b) => a.low - b.low)
  type Segment = (typeof segments)[number]
  const side = (s: Segment, x: number, y: number) => (s.bx - s.ax) * (y - s.ay) - (s.by - s.ay) * (x - s.ax)
  for (let j = 0; j < n; j++) {
    const s = segments[j]
    for (let k = j + 1; k < n && segments[k].low <= s.high; k++) {
      const t = segments[k]
      const apart = Math.abs(s.i - t.i)
      if (apart === 1 || apart === n - 1) continue
      if (side(s, t.ax, t.ay) * side(s, t.bx, t.by) <= 0 && side(t, s.ax, s.ay) * side(t, s.bx, s.by) <= 0) return true
    }
  }
  return false
}

/** Points of the finished inner wall, on a grid that includes its corners. */
const GRID_U = [0, 0.02, 0.08, 0.17, 0.27, 0.38, 0.5, 0.62, 0.73, 0.83, 0.92, 0.98, 1]
const GRID_V = [0.003, 0.01, 0.99, 0.997, ...Array.from({ length: 49 }, (_, i) => i / 48)].sort((a, b) => a - b)
/** Steps between two heights of that grid at which the inner wall is checked for running through itself. */
const BETWEEN = 10

interface Surface {
  EvalD0(u: number, v: number): XYZ
  Bounds(a: number, b: number, c: number, d: number): { U1: number; U2: number; V1: number; V2: number }
  delete(): void
}

/** The surface of an inner face as a function over 0..1 by 0..1; v runs from the start to the end. */
function surfaceOf(face: Face, scope: Scope): (u: number, v: number) => Vec3 {
  const surface = scope.track(getOC().BRep_Tool.Surface(face.wrapped)) as unknown as Surface
  const { U1, U2, V1, V2 } = surface.Bounds(0, 0, 0, 0)
  return (u, v) => read(surface.EvalD0(U1 + u * (U2 - U1), V1 + v * (V2 - V1)))
}

/** Whether the inner walls run through each other anywhere; `rows` are outlines at the heights of the grid. */
function wallsCross(rows: Vec3[][], normal: Vec3): boolean {
  return rows.some((row, r) => {
    const next = rows[r + 1]
    if (!next) return crossesItself(row, normal)
    // Straight between two heights, as the walls are apart from their slight bend. Corners can meet very briefly.
    for (let i = 0; i < BETWEEN; i++) {
      if (crossesItself(row.map((p, k) => add(p, sub(next[k], p), i / BETWEEN)), normal)) return true
    }
    return false
  })
}

/** Whether every sampled point of the inner wall lies one thickness from its own side, and no less from any other. */
function wallIsEven(loft: RuledLoft, sides: Rulings[], inner: ((u: number, v: number) => Vec3)[], thickness: number): boolean {
  const ends = [loft.start.plane, loft.end.plane]
  const tol = Math.max(WALL_TOL, WALL_TOL * thickness)
  return sides.every((own, i) =>
    GRID_V.every((v) =>
      GRID_U.every((u) => {
        const p = inner[i](u, v)
        // Past an open end there is nothing left to cut.
        if (ends.some((e) => dot(sub(p, e.point), e.normal) < 0)) return true
        if (!(own.distance(p, 10 * thickness) <= thickness + tol)) return false
        return sides.every((side) => side.clear(p, thickness - tol) || side.distance(p) >= thickness - tol)
      }),
    ),
  )
}

/**
 * The inside of `body` as a solid to cut away, for a wall of `thickness` with `open` (ends of the loft) left open.
 * Faces are named '<featureId>/inner/<name of the outer face>', as the direct shell names them. Null when the body
 * is not a plain loft between two flat ends, or when no even wall of this thickness fits.
 */
export function loftInside(featureId: string, body: BuiltBody, open: AnyShape[], thickness: number): BuiltBody | null {
  const oc = getOC()
  const scope = new Scope()
  let shape: AnyShape | null = null
  try {
    const loft = readLoft(body, scope)
    if (!loft) return null
    const isOpen = (f: Face) => open.some((o) => o.hashCode === f.hashCode)
    if (open.length !== [loft.start.face, loft.end.face].filter(isOpen).length) return null

    // The inside starts one wall in from a closed end, and a little outside an open one.
    const depth = (f: Face) => (isOpen(f) ? -OVERSHOOT * thickness : thickness)
    const from: Plane = { ...loft.start.plane, point: add(loft.start.plane.point, loft.start.plane.normal, depth(loft.start.face)) }
    const to: Plane = { ...loft.end.plane, point: add(loft.end.plane.point, loft.end.plane.normal, depth(loft.end.face)) }
    const turn = turnOf(loft)
    const rulings = loft.sides.map((side) => new Rulings(side))
    const nameOf = (outer: Face) => `${featureId}/inner/${body.faceNames.get(outer.hashCode) ?? 'face'}`
    /** How much longer the outline of the inside is at the end than at the start; known after the first round. */
    let shrink = 1
    for (const levels of LEVELS) {
      const outlines: Vec3[][][] = []
      for (let i = 0; i < levels; i++) {
        // Half of them by size: at the small end of a steep taper the inside changes fastest.
        const even = i / (levels - 1)
        const k = Math.abs(shrink - 1) < 1e-3 ? even : (even + (shrink ** even - 1) / (shrink - 1)) / 2
        // Planes that swing from one end to the other, so ends at an angle work too.
        const height = (p: Vec3) => (1 - k) * dot(sub(p, from.point), from.normal) - k * dot(sub(p, to.point), to.normal)
        const normal = unit(add([(1 - k) * from.normal[0], (1 - k) * from.normal[1], (1 - k) * from.normal[2]], to.normal, -k))
        const outline = innerOutline(loft, thickness, turn, height, normal, k)
        // Checked before anything is built: OpenCascade needs a lot of memory for a crossed outline, and accepts it.
        if (crossesItself(outline.flatMap((points) => points.slice(0, -1)), normal)) return null
        outlines.push(outline)
      }

      shrink = girth(outlines[levels - 1]) / girth(outlines[0])

      const through = scope.track(new oc.BRepOffsetAPI_ThruSections(true, false, 1e-6))
      through.CheckCompatibility(false)
      for (const outline of outlines) {
        const edges = outline.map((points) => scope.track(curveThrough(points, scope)))
        through.AddWire(scope.track(assembleWire(edges)).wrapped)
      }
      through.Build()
      if (!through.IsDone()) return null
      shape = cast(through.Shape())
      const faces = shape.faces.map((f) => scope.track(f) as Face)
      if (shape.solids.length !== 1 || faces.length !== loft.sides.length + 2) return null

      const faceNames = new Map<number, string>()
      faceNames.set(scope.track(cast(through.FirstShape())).hashCode, nameOf(loft.start.face))
      faceNames.set(scope.track(cast(through.LastShape())).hashCode, nameOf(loft.end.face))
      const walls = faces.filter((f) => !faceNames.has(f.hashCode)).map((face) => ({ face, at: surfaceOf(face, scope) }))
      // The face of a side is the one whose lower edge runs along the first outline of that side.
      const flipped: boolean[] = []
      const inner = loft.sides.map((side, i) => {
        const outline = outlines[0][i]
        const gap = ({ at }: (typeof walls)[number]) => {
          const p = at(0.5, 0)
          return Math.min(...outline.slice(1).map((q, k) => toSegment(p, outline[k], q, 0)))
        }
        const wall = walls.reduce((best, w) => (gap(w) < gap(best) ? w : best))
        faceNames.set(wall.face.hashCode, nameOf(side.face))
        const corner = wall.at(0, 0)
        flipped.push(len(sub(corner, outline[0])) > len(sub(corner, outline[SAMPLES])))
        return wall.at
      })
      if (faceNames.size !== faces.length) return null
      // Walls that pass through each other between two planes, each still far enough from the outside.
      const across = sub(loft.end.plane.normal, loft.start.plane.normal)
      const us = GRID_U.slice(0, -1)
      const rows = GRID_V.map((v) => inner.flatMap((at, i) => us.map((u) => at(flipped[i] ? 1 - u : u, v))))
      if (wallsCross(rows, across)) return null
      if (wallIsEven(loft, rulings, inner, thickness)) {
        const built: BuiltBody = { shape, faceNames, edgeNames: new Map() }
        shape = null
        return built
      }
      scope.track(shape)
      shape = null
    }
    return null
  } catch {
    // No even wall of this thickness: the caller reports the shell as failed.
    return null
  } finally {
    if (shape) scope.track(shape)
    scope.free()
  }
}
