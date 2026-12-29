import { fitTargets } from './predict'
import { NO_TUNING, simulate } from './simulate'
import type { Cata } from './tables'
import type { Recipe, Tuning } from './types'
const media = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }
export const notaMedia = (xs: Cata[]) => { const v = xs.filter(x => x.nota); return v.length ? v.reduce((a, x) => a + x.nota!, 0) / v.length : null }
/** La misma receta con lo que las catas echan en falta o les sobra. Devuelve también qué ha cambiado, en palabras */
export function conCambios(r: Recipe, xs: Cata[], tune: Tuning = NO_TUNING): { recipe: Recipe; cambios: string[] } {
  const cambios: string[] = [], pide = (k: 'aroma' | 'amargor' | 'cuerpo' | 'gas') => { const m = media(xs.map(x => x[k])); return Math.abs(m) >= .34 ? m : 0 }, tarde = (h: Recipe['hops'][number]) => h.use === 'whirlpool' || h.use === 'dry-hop' || (h.use === 'hervido' && h.min <= 15)
  let q = r; const aroma = pide('aroma'), amargor = pide('amargor'), cuerpo = pide('cuerpo'), gas = pide('gas'), ibu = simulate(r, tune).ibu
  if (aroma) { if (q.hops.some(tarde)) q = { ...q, hops: q.hops.map(h => tarde(h) ? { ...h, g: Math.round(h.g * (1 - .3 * aroma)) } : h) }; else if (aroma < 0 && q.hops.length) { const o = (h: Recipe['hops'][number]) => h.item.oil, item = [...q.hops].sort((a, b) => o(b) - o(a))[0].item; q = { ...q, hops: [...q.hops, { item, g: Math.round(q.batchL), use: 'hervido', min: 0, form: 'pellet' }] } } cambios.push(aroma < 0 ? 'más lúpulo al final, para el aroma' : 'menos lúpulo al final') }
  if (aroma || amargor) { const pre = q.hops.filter(tarde), meta = ibu * (1 - .18 * amargor); q = fitTargets({ ...q, hops: q.hops.filter(h => !tarde(h)) }, { ibu: Math.max(1, meta - (ibu ? simulate({ ...q, hops: pre }, tune).ibu : 0)) }, tune); q = { ...q, grains: r.grains, hops: [...q.hops.map(h => ({ ...h, g: Math.round(h.g) })), ...pre] } }
  if (amargor) cambios.push(amargor < 0 ? 'más amargor' : 'menos amargor')
  if (cuerpo) { const i = q.mash.steps.reduce((b, s, k, a) => s.min > a[b].min ? k : b, 0), t = Math.min(70, Math.max(62, q.mash.steps[i].temp - Math.round(2 * cuerpo))); if (t !== q.mash.steps[i].temp) { q = { ...q, mash: { ...q.mash, steps: q.mash.steps.map((s, k) => k === i ? { ...s, temp: t } : s) } }; cambios.push(`macerado a ${t} °C, para ${cuerpo < 0 ? 'más' : 'menos'} cuerpo`) } }
  if (gas) { const v = Math.min(4, Math.max(1.4, Math.round((q.pack.vols - .3 * gas) * 10) / 10)); q = { ...q, pack: { ...q.pack, vols: v } }; cambios.push(gas < 0 ? 'más gas' : 'menos gas') }
  return { recipe: q, cambios }
}
