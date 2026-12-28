import type { Recipe, Result } from '../../engine/src/index'
import { fmt, sg } from './ui'
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), lerp = (a: number, b: number, k: number) => a + (b - a) * k

/** Qué hay en cada recipiente en el momento p (0-5), o en su punto lleno si p es null */
export function levels(r: Recipe, s: Result, p: number | null) {
  const eq = r.equipment, mash = s.mash.volume / eq.mashTunL, pre = s.boil.pre / eq.kettleL, post = s.boil.post / eq.kettleL, ferm = r.batchL / eq.fermenterL
  if (p === null) return { hopper: s.mill.fill, milling: 1, mash, kettle: pre, boil: 1, ferm, activity: 0.5, glass: 1, sugar: 1 }
  const up = (a: number, b: number) => clamp((p - a) / (b - a), 0, 1)
  let hopper = 0
  if (p < 1 && s.mill.loads) { const q = p * s.mill.loads, j = Math.floor(q), amount = j === s.mill.loads - 1 ? s.mill.kg - s.mill.loadKg * j : s.mill.loadKg; hopper = amount / s.mill.loadKg * (1 - (q - j)) }
  const f = s.ferm.points, day = f[Math.min(f.length - 1, Math.round(clamp(p - 3, 0, 1) * (f.length - 1)))]
  return { hopper, milling: p < 1 ? 1 : 0, mash: mash * up(1, 1.12) * (1 - up(1.85, 2)), kettle: p < 2 ? pre * up(1.85, 2) : lerp(pre, post, up(2, 2.88)) * (1 - up(2.9, 3)), boil: p > 2.08 && p < 2.88 ? 1 : 0, ferm: ferm * up(2.9, 3) * (1 - up(3.97, 4.1)), activity: p >= 3 && p < 4 ? day.activity * 1.6 : 0, glass: up(4.05, 4.45), sugar: up(1.1, 1.8) }
}
/** Frase y dato para la línea de tiempo */
export function moment(r: Recipe, s: Result, p: number) {
  const i = Math.min(4, Math.floor(p)), k = Math.min(1, p - i)
  if (i === 0) return `Moliendo, minuto ${fmt(k * s.mill.total)}. Carga ${Math.min(s.mill.loads, Math.floor(k * s.mill.loads) + 1)} de ${s.mill.loads}`
  if (i === 1) { const m = s.mash.points[Math.round(k * (s.mash.points.length - 1))]; return `Macerando, minuto ${m.min}. ${fmt(m.temp)} °C, ${Math.round(m.converted * 100)} % del almidón convertido` }
  if (i === 2) return `Hirviendo, minuto ${Math.round(k * r.boil.min)}. Llevas ${Math.round(s.boil.ibuAt(k * r.boil.min))} IBU`
  if (i === 3) { const f = s.ferm.points[Math.round(k * (s.ferm.points.length - 1))]; return `Fermentando, día ${fmt(f.day)}. Densidad ${sg(f.sg)}, ${fmt(f.abv)} % de alcohol` }
  return k < 0.45 ? 'Sirviendo tu cerveza' : `Lista: ${fmt(s.abv)} % de alcohol y ${Math.round(s.ibu)} IBU`
}

