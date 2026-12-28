import * as THREE from 'three'
import { ligero } from './calidad'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
type P = [number, number]
export const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
/** Trozo de cilindro con la textura a escala real. El ángulo 0 mira al frente */
export function arco(r: number, y0: number, y1: number, a0: number, a1: number, tile = 1.6) {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, Math.max(8, Math.ceil((ligero ? 40 : 72) * (a1 - a0) / 6.283)), 1, true, a0, a1 - a0), uv = g.attributes.uv; g.translate(0, (y0 + y1) / 2, 0)
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (a0 + uv.getX(i) * (a1 - a0)) * Math.max(1, Math.round(r * 6.283 / tile)) / 6.283, (y0 + uv.getY(i) * (y1 - y0)) / tile)
  return g
}
/** Cilindro con un hueco rectangular al frente */
export const conHueco = (r: number, h: number, a: number, w0: number, w1: number) => mergeGeometries([arco(r, 0, w0, -Math.PI, Math.PI), arco(r, w1, h, -Math.PI, Math.PI), arco(r, w0, w1, a, Math.PI * 2 - a)])!
/** Perfil suave girado sobre su eje */
export function torno(pts: P[], lados = 96, suave = true, tile = 1.6) {
  const n = ligero ? Math.ceil(lados / 2) : lados
  const v = pts.map(p => new THREE.Vector2(...p)), q = suave ? new THREE.SplineCurve(v).getPoints(pts.length * (ligero ? 4 : 7)) : v; q.forEach(p => { p.x = Math.max(0, p.x) })
  const g = new THREE.LatheGeometry(q, n), uv = g.attributes.uv, pos = g.attributes.position, R = Math.max(...pts.map(p => p[0]))
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(R * 6.283 / tile)), pos.getY(i) / tile); return g
}
/** Contorno rectangular redondeado, con su normal hacia fuera */
function contorno(w: number, h: number, r: number) {
  const out: { x: number; y: number; nx: number; ny: number }[] = [], side = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.05)); for (let i = 0; i < n; i++) out.push({ x: x0 + (x1 - x0) * i / n, y: y0 + (y1 - y0) * i / n, nx, ny }) }, corner = (cx: number, cy: number, a: number) => { for (let i = 0; i < 8; i++) { const t = a + Math.PI / 2 * i / 8; out.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r, nx: Math.cos(t), ny: Math.sin(t) }) } }
  const a = w / 2 - r, b = h / 2 - r
  side(w / 2, -b, w / 2, b, 1, 0); corner(a, b, 0); side(a, h / 2, -a, h / 2, 0, 1); corner(-a, b, Math.PI / 2); side(-w / 2, b, -w / 2, -b, -1, 0); corner(-a, -b, Math.PI); side(-a, -h / 2, a, -h / 2, 0, -1); corner(a, -b, Math.PI * 1.5); return out
}
/** Marco atornillado, curvado sobre un cilindro de radio R */
export function marco(R: number, w: number, h: number, y: number, ancho: number, fondo: number) {
  const c = contorno(w, h, 0.07), b = fondo * 0.35, prof: P[] = [[-0.02, -0.12], [0, fondo - b], [b, fondo], [ancho - b, fondo], [ancho, fondo - b], [ancho, -0.03]], pos: number[] = [], idx: number[] = [], m = prof.length
  c.forEach(p => prof.forEach(([o, z]) => { const a = (p.x + p.nx * o) / R; pos.push(Math.sin(a) * (R + z), y + p.y + p.ny * o, Math.cos(a) * (R + z)) }))
  c.forEach((_, i) => { const j = (i + 1) % c.length; for (let k = 0; k < m - 1; k++) { const A = i * m + k, B = j * m + k; idx.push(A, B, A + 1, B, B + 1, A + 1) } })
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); return g
}
export function tornillos(R: number, w: number, h: number, y: number, ancho: number, fondo: number, n: number) {
  const c = contorno(w, h, 0.07), parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < n; i++) { const p = c[Math.floor((i + 0.5) / n * c.length)], a = (p.x + p.nx * ancho / 2) / R, r = R + fondo, wash = new THREE.CylinderGeometry(0.034, 0.034, 0.012, 16), hex = new THREE.CylinderGeometry(0.023, 0.025, 0.03, 6); hex.translate(0, 0.018, 0); const g = mergeGeometries([wash, hex])!; g.rotateY(i); g.rotateX(Math.PI / 2); g.rotateY(a); g.translate(Math.sin(a) * r, y + p.y + p.ny * ancho / 2, Math.cos(a) * r); parts.push(g) }
  return mergeGeometries(parts)!
}
/** Remaches repartidos en un aro */
export function remaches(R: number, y: number, n: number, s = 0.022) { const parts = Array.from({ length: n }, (_, i) => { const g = new THREE.SphereGeometry(s, 8, 5), a = i / n * 6.283; g.translate(Math.sin(a) * R, y, Math.cos(a) * R); return g }); return mergeGeometries(parts)! }
export function tubo(pts: [number, number, number][], r: number, codo = 0.16, seg = 14) {
  const v = pts.map(p => new THREE.Vector3(...p)), path = new THREE.CurvePath<THREE.Vector3>(); let from = v[0]
  for (let i = 1; i < v.length; i++) { const last = i === v.length - 1, d = v[i].clone().sub(v[i - 1]).normalize(), end = last ? v[i] : v[i].clone().addScaledVector(d, -codo); path.add(new THREE.LineCurve3(from, end)); if (!last) { const out = v[i].clone().addScaledVector(v[i + 1].clone().sub(v[i]).normalize(), codo); path.add(new THREE.QuadraticBezierCurve3(end, v[i], out)); from = out } }
  return new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, ligero ? 48 : 96, r, ligero ? 8 : seg)
}
/** Grano de cebada */
export function cebada() { const g = new THREE.SphereGeometry(1, 7, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), w = 0.36 * (1 - 0.25 * y), z = p.getZ(i); p.setXYZ(i, p.getX(i) * w, y, z * w + (z > 0.6 ? -0.07 : 0)) } g.computeVertexNormals(); return g }
/** Flor de lúpulo: brácteas en espiral */
export function flor() {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 30; i++) { const t = i / 29, g = new THREE.SphereGeometry(0.3, 6, 3, 0, Math.PI * 2, 0, Math.PI * 0.5), y = 0.62 - t * 1.25, r = 0.46 * Math.sin(Math.PI * (0.14 + 0.8 * t)); g.scale(0.85, 0.5, 1.35); g.rotateX(1.15 - t * 0.35); g.translate(0, 0, r); g.rotateY(i * 2.4); g.translate(0, y, 0); parts.push(g) }
  return mergeGeometries(parts)!
}
/** Panel plano entre cuatro esquinas, con grosor visual por las dos caras */
export function panel(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, d].flatMap(v => [v.x, v.y, v.z]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([a, b, c, d].flatMap(v => [(Math.abs(a.x - b.x) > Math.abs(a.z - b.z) ? v.x : v.z) * 0.9, v.y * 0.9]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g }
export const unir = (xs: THREE.BufferGeometry[]) => mergeGeometries(xs.map(g => g.index ? g : g))!
