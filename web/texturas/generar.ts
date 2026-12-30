import * as THREE from 'three'
/** Texturas generadas al vuelo: relieve, rugosidad y color. Todas se repiten sin costuras. */
const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const mod = (a: number, n: number) => ((a % n) + n) % n
function noise(x: number, y: number, px: number, py: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = mod(xi, px), b = mod(xi + 1, px), c = mod(yi, py), d = mod(yi + 1, py)
  return (hash(a, c, s) * (1 - u) + hash(b, c, s) * u) * (1 - v) + (hash(a, d, s) * (1 - u) + hash(b, d, s) * u) * v
}
function fbm(u: number, v: number, fx: number, fy: number, oct: number, s: number) { let t = 0, a = 0.5, n = 0; for (let o = 0; o < oct; o++) { t += noise(u * fx, v * fy, fx, fy, s + o) * a; n += a; a /= 2; fx *= 2; fy *= 2 } return t / n }
type Field = (u: number, v: number) => number
const grid = (n: number, f: Field) => { const h = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = f((x + 0.5) / n, (y + 0.5) / n); return h }
function finish(t: THREE.Texture, srgb = false) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t }
function normal(h: Float32Array, n: number, k: number) {
  const d = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (h[y * n + mod(x + 1, n)] - h[y * n + mod(x - 1, n)]) * k, dy = (h[mod(y + 1, n) * n + x] - h[mod(y - 1, n) * n + x]) * k, l = 1 / Math.hypot(dx, dy, 1), i = (y * n + x) * 4
    d[i] = (-dx * l * 0.5 + 0.5) * 255; d[i + 1] = (-dy * l * 0.5 + 0.5) * 255; d[i + 2] = (l * 0.5 + 0.5) * 255; d[i + 3] = 255
  }
  return finish(new THREE.DataTexture(d, n, n))
}
const gray = (h: Float32Array, n: number, lo: number, hi: number) => { const d = new Uint8Array(n * n * 4); h.forEach((v, i) => { const q = (lo + (hi - lo) * Math.min(1, Math.max(0, v))) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = q; d[i * 4 + 3] = 255 }); return finish(new THREE.DataTexture(d, n, n)) }
function color(n: number, f: (u: number, v: number) => [number, number, number]) { const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = f((x + 0.5) / n, (y + 0.5) / n), i = (y * n + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255 } return finish(new THREE.DataTexture(d, n, n), true) }
/** Distancia a los dos puntos más cercanos de una nube repetible */
function cells(u: number, v: number, n: number, s: number, jitter = 0.8) { const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = mod(xi + i, n), cy = mod(yi + j, n), dx = xi + i + 0.5 + (hash(cx, cy, s) - 0.5) * jitter - x, dy = yi + j + 0.5 + (hash(cx, cy, s + 1) - 0.5) * jitter - y, d = Math.hypot(dx, dy); if (d < a) { b = a; a = d } else if (d < b) b = d } return [a, b] as const }
const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()) }
const mix = (a: number[], b: number[], k: number) => a.map((x, i) => x + (b[i] - x) * k) as [number, number, number]

/** Acero cepillado: rayas horizontales finas */
export const cepillado = once(() => {
  const n = 1024
  const h = grid(n, (u, v) => {
    const y = v + .0008 * fbm(u, v, 6, 5, 2, 551)
    return .52 * noise(3*u, 510*y, 3, 510, 3) + .34 * noise(36*u, 800*y, 36, 800, 8)
      + .14 * noise(220*u, 720*y, 220, 720, 18)
  })
  // Arañazos aislados, con caída suave en los extremos y repetición periódica.
  for (let i = 0; i < 470; i++) {
    const x = n * hash(i, 0, 45), y = n * hash(i, 1, 45)
    const largo = 10 + 146 * hash(i, 2, 45) ** 3, pendiente = (hash(i, 3, 45) - .5) * .35
    for (let j = 0; j < largo; j++) {
      const k = mod(Math.floor(y + pendiente*j), n)*n + mod(Math.floor(x+j), n)
      h[k] -= .26 * Math.sin(Math.PI*j/largo)
    }
  }
  const g = grid(n, (u, v) => .52 * fbm(u, v, 4, 226, 2, 21) + .48 * fbm(u, v, 7, 9, 5, 5))
  for (let i = 0; i < h.length; i++) g[i] += Math.max(0, .27-h[i])
  return { normal: normal(h, n, .83), rough: gray(g, n, .55, 1) }
})
/** Cobre martillado con pátina */
export const martillado = once(() => { const n = 768, h = grid(n, (u, v) => { let w = 0, t = 0; const N = 23, x = u * N + .4*fbm(u,v,5,8,3,66), y = v * N + .5*fbm(u,v,6,7,3,2), xi = Math.floor(x), yi = Math.floor(y); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = mod(xi + i, N), cy = mod(yi + j, N), d = Math.hypot(xi + i + 0.5 + (hash(cx, cy, 4) - 0.5) * 0.6 - x, yi + j + 0.5 + (hash(cx, cy, 5) - 0.5) * 0.6 - y), e = Math.exp(-11 * d); w += e; t += e * d } return (t / w) ** 2 * 1.4 + .075*fbm(u,v,61,64,3,84) }), r = grid(n, (u, v) => fbm(u, v, 8, 8, 5, 40)); return { normal: normal(h, n, 5), rough: gray(r, n, 0.5, 1), color: color(n, (u, v) => { const k = fbm(u, v, 4, 4, 5, 60), w = Math.max(0, k - 0.43) * 2.45; return mix([255, 255, 255], [196, 150, 128], w) }) } })
/** Azulejo de metro biselado. Una repetición son 4 x 8 piezas */
export const azulejo = once(() => {
  const n = 1024, C = 4, R = 8, g = 0.012
  const at = (u: number, v: number) => { const r = Math.floor(v * R), x = u * C + (r % 2 ? 0.5 : 0), c = mod(Math.floor(x), C), fx = x - Math.floor(x), fy = v * R - r, dx = Math.min(fx, 1 - fx) / C, dy = Math.min(fy, 1 - fy) / R; return { r, c, fx, fy, e: Math.min(dx, dy) } }
  const h = grid(n, (u, v) => { const t = at(u, v); if (t.e < g / 2) return 0.1 + 0.05 * fbm(u, v, 128, 128, 2, 9); const b = Math.min(1, (t.e - g / 2) / 0.006), tilt = ((hash(t.c, t.r, 3) - 0.5) * (t.fx - 0.5) + (hash(t.c, t.r, 4) - 0.5) * (t.fy - 0.5)) * 0.5; return 0.35 + 0.65 * (1 - (1 - b) ** 2) + tilt + 0.09 * fbm(u, v, 9, 14, 3, 12) })
  const tint = [[214, 229, 248], [226, 236, 249], [203, 220, 243], [236, 242, 250]]
  return { normal: normal(h, n, 2.6), rough: gray(grid(n, (u, v) => at(u, v).e < g / 2 ? 1 : 0.12 + 0.12 * fbm(u, v, 12, 12, 3, 31)), n, 0, 1), color: color(n, (u, v) => { const t = at(u, v); if (t.e < g / 2) { const k = 196 + 24 * fbm(u, v, 64, 64, 2, 2); return [k, k - 3, k - 8] } const q = hash(t.c, t.r, 7), base = q > 0.8 ? tint[Math.floor(hash(t.c, t.r, 8) * 4)] : [248, 247, 243], k = 1 - 0.035 * hash(t.c, t.r, 9) - 0.03 * fbm(u, v, 8, 8, 3, 5); return [base[0] * k, base[1] * k, base[2] * k] }) }
})
/** Encimera de roble: listones con veta */
export const roble = once(() => {
  const n = 1024, L = 8
  const veta = (u: number, v: number) => { const l = Math.floor(v * L), off = hash(l, 1, 2), f = v * L - l, w = fbm(u + off, v, 3, 24, 4, l * 7 + 5), ring = 0.5 + 0.5 * Math.sin((f * 5 + w * 7 + off * 9) * 6.283), pore = fbm(u, v, 24, 512, 2, 77); return { l, f, k: 0.55 * ring * 0.6 + 0.45 * w + (pore > 0.66 ? 0.35 : 0), pore, u: u + off } }
  const joint = (q: ReturnType<typeof veta>) => { const len = (q.u * 2) % 1; return Math.min(Math.min(q.f, 1 - q.f) / L, Math.min(len, 1 - len) / 2) }
  return { normal: normal(grid(n, (u, v) => { const q = veta(u, v); return Math.min(1, joint(q) / 0.0022) * 0.5 - q.k * 0.12 }), n, 2), rough: gray(grid(n, (u, v) => veta(u, v).k), n, 0.42, 0.66), color: color(n, (u, v) => { const q = veta(u, v), piece = Math.floor(q.u * 2), tone = 0.88 + 0.2 * hash(q.l, piece, 9), c = mix([196, 146, 92], [122, 76, 40], Math.min(1, q.k)), s = tone * (joint(q) < 0.0012 ? 0.55 : 1); return [Math.min(255, c[0] * s), c[1] * s, c[2] * s] }) }
})
/** Pared pintada */
export const pared = once(() => { const n = 256; return normal(grid(n, (u, v) => fbm(u, v, 32, 32, 3, 15)), n, 0.9) })
/** Moleteado de los rodillos */
export const moleteado = once(() => { const n = 256; return normal(grid(n, (u, v) => Math.max(Math.abs(((u + v) * 16) % 1 - 0.5), Math.abs((mod(u - v, 1) * 16) % 1 - 0.5))), n, 9) })
/** Espuma: burbujas de dos tamaños */
export const espuma = once(() => { const n = 512, h = grid(n, (u, v) => { const [a, b] = cells(u, v, 26, 5), [c, d] = cells(u, v, 64, 9); return Math.min(1, (b - a) * 1.7) * 0.75 + Math.min(1, (d - c) * 1.5) * 0.4 }); return { normal: normal(h, n, 1.8), color: gray(h, n, 0.7, 1) } })
/** Ondas del líquido */
export const ondas = once(() => { const n = 256; return normal(grid(n, (u, v) => fbm(u, v, 5, 5, 4, 70)), n, 3) })
/** Humo suave para el vapor */
export const vapor = once(() => { const n = 128, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, r = Math.hypot(u - 0.5, v - 0.5) * 2, a = Math.max(0, 1 - r) ** 1.4 * Math.max(0, fbm(u, v, 4, 4, 4, 33) * 1.9 - 0.45), i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.min(255, a * 255) } return finish(new THREE.DataTexture(d, n, n)) })
/** Sombra de contacto */
export const contacto = once(() => { const n = 128, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x / n - 0.5, y / n - 0.5) * 2, i = (y * n + x) * 4; d[i + 3] = 255 * Math.min(1, Math.max(0, (1 - r) / 0.34)) ** 1.8 } return finish(new THREE.DataTexture(d, n, n)) })
/** Montón de grano visto de cerca */
export const grano = once(() => {
  const n = 512, c = document.createElement('canvas'), b = document.createElement('canvas'); c.width = c.height = b.width = b.height = n
  const g = c.getContext('2d')!, q = b.getContext('2d')!; g.fillStyle = '#4d3a22'; g.fillRect(0, 0, n, n); q.fillStyle = '#000'; q.fillRect(0, 0, n, n)
  for (let i = 0; i < 2600; i++) { const x = hash(i, 1, 1) * n, y = hash(i, 2, 1) * n, a = hash(i, 3, 1) * 6.28, l = 11 + hash(i, 4, 1) * 5, w = l * 0.4, t = 200 + hash(i, 5, 1) * 55, z = i / 2600
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox < -20 || x + ox > n + 20 || y + oy < -20 || y + oy > n + 20) continue
      for (const [k, col] of [[g, null], [q, z]] as const) { k.save(); k.translate(x + ox, y + oy); k.rotate(a); const f = k.createRadialGradient(-l * 0.15, -w * 0.3, 1, 0, 0, l); if (col === null) { f.addColorStop(0, `rgb(${t},${t * 0.86},${t * 0.62})`); f.addColorStop(0.6, `rgb(${t * 0.78},${t * 0.62},${t * 0.4})`); f.addColorStop(1, `rgb(${t * 0.42},${t * 0.31},${t * 0.18})`) } else { const p = 90 + col * 150; f.addColorStop(0, `rgb(${p},${p},${p})`); f.addColorStop(1, 'rgb(20,20,20)') } k.fillStyle = f; k.beginPath(); k.ellipse(0, 0, l, w, 0, 0, 7); k.fill(); if (col === null) { k.strokeStyle = 'rgba(70,45,20,.5)'; k.lineWidth = 1; k.beginPath(); k.moveTo(-l * 0.8, 0); k.lineTo(l * 0.8, 0); k.stroke() } k.restore() } } }
  return { color: finish(new THREE.CanvasTexture(c), true), bump: finish(new THREE.CanvasTexture(b)) }
})
/** Espuma de verdad: burbujas empaquetadas de muchos tamaños, cada una con su relieve */
function empaquetar(n: number, radios: [number, number][], hueco: number, s: number, condensacion = false) {
  const C = 64, cel: number[][] = Array.from({ length: C * C }, () => []), X: number[] = [], Y: number[] = [], R: number[] = []; let k = 0
  for (const [r, tries] of radios) for (let i = 0; i < tries; i++) { const x = hash(k, 1, s), y = hash(k, 2, s), q = r * (0.75 + 0.5 * hash(k, 3, s)); k++; const m = Math.ceil((q + radios[0][0] * 1.25) * C), cx = Math.floor(x * C), cy = Math.floor(y * C); let ok = true
    for (let b = -m; b <= m && ok; b++) for (let a = -m; a <= m && ok; a++) for (const j of cel[mod(cy + b, C) * C + mod(cx + a, C)]) { let dx = Math.abs(X[j] - x), dy = Math.abs(Y[j] - y); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); if (dx * dx + dy * dy < ((R[j] + q) * hueco) ** 2) { ok = false; break } }
    if (ok) { cel[cy * C + cx].push(X.length); X.push(x); Y.push(y); R.push(q) } }
  const h = new Float32Array(n*n)
  X.forEach((x, i) => {
    const r = R[i] * n * 1.06, a = x * n, b = Y[i] * n
    const grande = Math.min(1, R[i] / radios[0][0])
    const alto = condensacion ? 1 + grande**2 * (.12 + hash(i, 9, s) * .92) : 1
    for (let v = Math.floor(b-r*alto); v <= b+r*alto; v++) {
      const dy = (v+.5-b)/(r*alto)
      const ancho = condensacion ? 1 + .22 * dy * grande : 1
      for (let u = Math.floor(a-r*1.25); u <= a+r*1.25; u++) {
        const d = Math.hypot((u+.5-a)/(r*ancho), dy)
        if (d >= 1) continue
        const p = mod(v,n)*n + mod(u,n)
        const relieve = condensacion ? Math.sqrt(1-d*d) : (1-d*d)**.34
        h[p] = Math.max(h[p], relieve * (.45+.55*grande))
      }
    }
  })
  return h
}
export const espumaReal = once(() => { const n = 1024, h = empaquetar(n, [[0.021, 260], [0.014, 1600], [0.0085, 9000], [0.005, 40000], [0.0032, 90000]], 0.9, 91); return { normal: normal(h, n, 5), alto: gray(h, n, 0, 1) } })
/** Gotas de condensación, sueltas y de tamaños muy distintos */
export const gotas = once(() => { const n = 1024, h = empaquetar(n, [[0.014, 24], [0.0085, 165], [0.005, 1380], [0.0028, 7800]], 1.27, 17, true); for (let i = 0; i < h.length; i++) h[i] = Math.min(1, h[i] * 1.5); return { normal: normal(h, n, 5), alto: gray(h, n, 0, 1) } })
