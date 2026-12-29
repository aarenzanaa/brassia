import { corregir } from './brau'
import type { Result } from './simulate'
import type { Datos, Lectura, Receta } from './tables'
const DIA = 864e5
export interface Punto2 { day: number; sg: number }
export interface Fermentando { dia: number; estado: 'sin' | 'bien' | 'lenta' | 'rapida' | 'parada' | 'lista'; titulo: string; texto: string; lecturas: (Punto2 & { id: number })[]; prevista: Punto2[]; /** la curva, corregida con las lecturas */ ajustada: Punto2[] | null; final: number; diaFin: number | null }
const momento = (fecha: string, hora: string | null) => Date.parse(`${fecha}T${hora ?? '12:00'}:00Z`)
/** Compara las lecturas de densidad con la curva prevista y dice cómo va */
export function fermentando(d: Datos, r: Receta, xs: Lectura[], s: Result, ahora: string): Fermentando | null {
  if (!r.fecha) return null
  const t0 = momento(r.fecha, '18:00'), og = (corregir(d, r.densidad_caliente, r.temperatura) ?? s.og * 1000) / 1000, og0 = s.og, lim0 = og - (og - 1) * (og0 - s.fgLimit) / (og0 - 1 || 1), hecho = s.ferm.points.map(p => ({ day: p.day, x: (og0 - p.sg) / (og0 - s.fgLimit || 1) }))
  const done = (day: number) => { if (day <= 0) return 0; const i = hecho.findIndex(p => p.day >= day); if (i < 0) return hecho.at(-1)!.x; if (!i) return hecho[0].x; const a = hecho[i - 1], b = hecho[i]; return a.x + (b.x - a.x) * (day - a.day) / (b.day - a.day || 1) }
  const lecturas = xs.filter(x => x.densidad && x.fecha).map(x => ({ id: x.id, day: Math.max(0, (momento(x.fecha!, x.hora) - t0) / DIA), sg: corregir(d, x.densidad, x.temperatura)! / 1000 })).sort((a, b) => a.day - b.day)
  const dia = Math.max(0, (momento(ahora, '18:00') - t0) / DIA), last = lecturas.at(-1), fin = Math.max(s.ferm.days, last?.day ?? 0) + 1
  const curva = (k: number, lim: number) => Array.from({ length: 61 }, (_, i) => { const day = fin * i / 60; return { day, sg: og - (og - lim) * done(day * k) } })
  const prevista = curva(1, lim0), acaba = (k: number) => { const p = hecho.find(q => q.x >= 0.985); return p ? p.day / k : null }
  if (!last) return { dia, estado: 'sin', titulo: 'Aún sin medidas', texto: `Ahora debería rondar ${Math.round((og - (og - lim0) * done(dia)) * 1000)}. Mide y apúntalo para ver si va como toca.`, lecturas, prevista, ajustada: null, final: lim0, diaFin: acaba(1) }
  // Ritmo y densidad final que mejor explican lo medido; con pocas lecturas manda lo previsto
  let best = { e: Infinity, k: 1, lim: lim0 }
  for (let lk = -1.2; lk <= 1.2; lk += 0.04) for (let dl = -8; dl <= 12; dl += 1) { const k = Math.exp(lk), lim = lim0 + dl / 1000; let e = (lk / 0.5) ** 2 + (dl / 3) ** 2; for (const p of lecturas) e += ((og - (og - lim) * done(p.day * k) - p.sg) * 1000 / 1.5) ** 2; if (e < best.e) best = { e, k, lim } }
  const { k, lim } = best, ref = [...lecturas].reverse().find(p => last.day - p.day >= 1.9), quieta = Boolean(ref && Math.abs(ref.sg - last.sg) <= 0.0011) && last.day >= 4, falta = (last.sg - lim0) * 1000, diaFin = acaba(k), base = { dia, lecturas, prevista, ajustada: curva(k, lim), final: lim, diaFin }
  const n = Math.round(last.sg * 1000)
  if (quieta && falta <= 4) return { ...base, estado: 'lista', titulo: 'Ha terminado', texto: `Lleva ${Math.round(last.day - ref!.day)} días en ${n} sin moverse. Ya puedes embotellar.` }
  if (quieta) return { ...base, estado: 'parada', titulo: 'Parece parada', texto: `Lleva ${Math.round(last.day - ref!.day)} días en ${n} y debería bajar hasta ${Math.round(lim0 * 1000)}. Sube 2 °C, remueve el fondo con suavidad y mide en 2 días. No la embotelles todavía.` }
  const desvio = (last.sg - (og - (og - lim0) * done(last.day))) * 1000, cuando = diaFin === null ? '' : diaFin <= dia ? ' Debería estar terminando: mide otra vez en 2 días.' : ` A este ritmo acabará hacia el día ${Math.ceil(diaFin)}, cerca de ${Math.round(lim * 1000)}.`
  if (desvio > 4) return { ...base, estado: 'lenta', titulo: 'Va más lenta de lo previsto', texto: `Está en ${n} y a estas alturas tocaba ${n - Math.round(desvio)}.${cuando}` }
  if (desvio < -4) return { ...base, estado: 'rapida', titulo: 'Va más rápida de lo previsto', texto: `Está en ${n} y a estas alturas tocaba ${n - Math.round(desvio)}.${cuando}` }
  return { ...base, estado: 'bien', titulo: 'Va como estaba previsto', texto: `Está en ${n}.${cuando}` }
}
