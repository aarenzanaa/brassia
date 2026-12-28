import { NO_TUNING, simulate, type Result } from './simulate'
import type { Equipment, Recipe, Style, Tuning } from './types'

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

/** Lleva la receta a otro volumen (y, si se quiere, a otro equipo) conservando densidad y amargor. */
export function scaleRecipe(r: Recipe, batchL: number, equipment: Equipment = r.equipment): Recipe {
  const before = simulate(r), k = batchL / r.batchL
  const out: Recipe = {
    ...r, batchL, equipment,
    grains: r.grains.map(g => ({ ...g, kg: g.kg * k })),
    hops: r.hops.map(h => ({ ...h, g: h.g * k })),
    yeast: { ...r.yeast, amount: r.yeast.amount * k },
    salts: { gypsum: r.salts.gypsum * k, cacl: r.salts.cacl * k, lactic: r.salts.lactic * k }
  }
  return tidy(fitTargets(out, { og: before.og, ibu: before.ibu }))
}
const round = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d
export const tidy = (r: Recipe): Recipe => ({
  ...r,
  grains: r.grains.map(g => ({ ...g, kg: round(g.kg, 3) })), hops: r.hops.map(h => ({ ...h, g: round(h.g, 1) })),
  yeast: { ...r.yeast, amount: r.yeast.item.unit === 'sobre' ? Math.max(1, Math.ceil(r.yeast.amount - 0.05)) : round(r.yeast.amount, 1) },
  salts: { gypsum: round(r.salts.gypsum, 1), cacl: round(r.salts.cacl, 1), lactic: round(r.salts.lactic, 1) }
})

/** Ajusta cantidades de grano y lúpulo hasta alcanzar densidad o alcohol, y amargor. */
export function fitTargets(r: Recipe, t: { og?: number; abv?: number; ibu?: number }, tune: Tuning = NO_TUNING): Recipe {
  let cur = r
  for (let i = 0; i < 25; i++) {
    const s = simulate(cur, tune)
    const g = t.og ? (t.og - 1) / (s.og - 1) : t.abv ? t.abv / s.abv : 1
    const h = t.ibu !== undefined && s.ibu > 0 ? t.ibu / s.ibu : 1
    if (!Number.isFinite(g) || !Number.isFinite(h) || (Math.abs(g - 1) < 1e-4 && Math.abs(h - 1) < 1e-4)) break
    cur = {
      ...cur,
      grains: cur.grains.map(x => ({ ...x, kg: x.kg * clamp(g, 0.5, 2) })),
      hops: cur.hops.map(x => x.use === 'dry-hop' ? x : { ...x, g: x.g * clamp(h, 0.2, 4) })
    }
  }
  return cur
}

export interface Band { lo: number; mid: number; hi: number }
/** Montecarlo: rango del 80 % por las variaciones normales de un día de elaboración. */
export function forecast(r: Recipe, tune: Tuning = NO_TUNING, n = 200, spread = 1) {
  let seed = 20261
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + 0.5) / 4294967296 }
  const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd())
  const keys = ['og', 'fg', 'abv', 'ibu', 'ebc'] as const
  const xs: Record<(typeof keys)[number], number[]> = { og: [], fg: [], abv: [], ibu: [], ebc: [] }
  for (let i = 0; i < n; i++) {
    const v: Recipe = {
      ...r, mash: { ...r.mash, steps: r.mash.steps.map(s => ({ ...s, temp: s.temp + gauss() * 0.7 })) }
    }
    const s = simulate(v, {
      eff: tune.eff * (1 + gauss() * 0.035 * spread), att: tune.att * (1 + gauss() * 0.022 * spread),
      ibu: tune.ibu * (1 + gauss() * 0.1), evap: tune.evap * (1 + gauss() * 0.08)
    })
    for (const k of keys) xs[k].push(k === 'ebc' ? s.ebc * (1 + gauss() * 0.06) : s[k])
  }
  const band = (a: number[]): Band => { a.sort((p, q) => p - q); const at = (p: number) => a[Math.floor(p * (a.length - 1))]; return { lo: at(0.1), mid: at(0.5), hi: at(0.9) } }
  return { og: band(xs.og), fg: band(xs.fg), abv: band(xs.abv), ibu: band(xs.ibu), ebc: band(xs.ebc) }
}
export type Forecast = ReturnType<typeof forecast>

/* ---------- Barridos: "¿y si...?" ---------- */
const setStep = <T extends object>(xs: T[], i: number, patch: Partial<T>) => xs.map((x, j) => j === i ? { ...x, ...patch } : x)
export const SWEEPS = {
  tolva: { label: 'Capacidad de la tolva', unit: 'L', min: 2, max: 30, get: (r: Recipe) => r.equipment.hopperL, set: (r: Recipe, v: number): Recipe => ({ ...r, equipment: { ...r.equipment, hopperL: v } }) },
  rodillos: { label: 'Separación de rodillos', unit: 'mm', min: 0.6, max: 2, get: (r: Recipe) => r.mill.gap, set: (r: Recipe, v: number): Recipe => ({ ...r, mill: { gap: v } }) },
  lote: { label: 'Tamaño del lote, mismos ingredientes', unit: 'L', min: 5, max: 100, get: (r: Recipe) => r.batchL, set: (r: Recipe, v: number): Recipe => ({ ...r, batchL: v }) },
  macerado: { label: 'Temperatura de macerado', unit: '°C', min: 58, max: 76, get: (r: Recipe) => r.mash.steps[0].temp, set: (r: Recipe, v: number): Recipe => ({ ...r, mash: { ...r.mash, steps: setStep(r.mash.steps, 0, { temp: v }) } }) },
  reposo: { label: 'Duración del macerado', unit: 'min', min: 10, max: 120, get: (r: Recipe) => r.mash.steps[0].min, set: (r: Recipe, v: number): Recipe => ({ ...r, mash: { ...r.mash, steps: setStep(r.mash.steps, 0, { min: Math.round(v) }) } }) },
  empaste: { label: 'Relación agua/grano', unit: 'L/kg', min: 2, max: 5, get: (r: Recipe) => r.mash.ratio, set: (r: Recipe, v: number): Recipe => ({ ...r, mash: { ...r.mash, ratio: v } }) },
  hervido: { label: 'Duración del hervido', unit: 'min', min: 15, max: 120, get: (r: Recipe) => r.boil.min, set: (r: Recipe, v: number): Recipe => ({ ...r, boil: { ...r.boil, min: v } }) },
  fermentacion: { label: 'Temperatura de fermentación', unit: '°C', min: 6, max: 34, get: (r: Recipe) => r.ferm.steps[0].temp, set: (r: Recipe, v: number): Recipe => ({ ...r, ferm: { ...r.ferm, steps: setStep(r.ferm.steps, 0, { temp: v }) } }) },
  dias: { label: 'Días de fermentación', unit: 'días', min: 1, max: 30, get: (r: Recipe) => r.ferm.steps[0].days, set: (r: Recipe, v: number): Recipe => ({ ...r, ferm: { ...r.ferm, steps: setStep(r.ferm.steps, 0, { days: v }) } }) },
  altitud: { label: 'Altitud de la cervecería', unit: 'm', min: 0, max: 3000, get: (r: Recipe) => r.equipment.altitude, set: (r: Recipe, v: number): Recipe => ({ ...r, equipment: { ...r.equipment, altitude: v } }) }
} as const
export type SweepKey = keyof typeof SWEEPS
export const OUTPUTS = {
  abv: { label: 'Alcohol', unit: '% vol', d: 2, get: (s: Result) => s.abv },
  og: { label: 'Densidad inicial', unit: '', d: 3, get: (s: Result) => s.og },
  fg: { label: 'Densidad final', unit: '', d: 3, get: (s: Result) => s.fg },
  ibu: { label: 'Amargor', unit: 'IBU', d: 0, get: (s: Result) => s.ibu },
  ebc: { label: 'Color', unit: 'EBC', d: 0, get: (s: Result) => s.ebc },
  eff: { label: 'Rendimiento del macerado', unit: '%', d: 1, get: (s: Result) => s.mash.efficiency * 100 },
  cargas: { label: 'Cargas de tolva', unit: '', d: 0, get: (s: Result) => s.mill.loads },
  moler: { label: 'Tiempo de molienda', unit: 'min', d: 1, get: (s: Result) => s.mill.total },
  atasco: { label: 'Riesgo de atasco', unit: '%', d: 0, get: (s: Result) => s.mash.stuck * 100 },
  cuerpo: { label: 'Cuerpo', unit: '/10', d: 1, get: (s: Result) => s.sensory.flavour.cuerpo },
  frutal: { label: 'Notas frutales', unit: '/10', d: 1, get: (s: Result) => s.sensory.flavour.frutal },
  coste: { label: 'Coste por litro', unit: '€', d: 2, get: (s: Result) => s.costPerL }
} as const
export type OutputKey = keyof typeof OUTPUTS
export function sweep(r: Recipe, key: SweepKey, tune: Tuning = NO_TUNING, n = 60) {
  const s = SWEEPS[key], cur = s.get(r), lo = Math.min(s.min, cur), hi = Math.max(s.max, cur * (key === 'lote' || key === 'tolva' ? 1.5 : 1))
  return Array.from({ length: n + 1 }, (_, i) => { const x = lo + (hi - lo) * i / n; return { x, s: simulate(s.set(r, x), tune) } })
}

/* ---------- Estilos ---------- */
export function styleMatch(s: Pick<Result, 'og' | 'fg' | 'abv' | 'ibu' | 'ebc'>, st: Style) {
  const parts = (['og', 'fg', 'abv', 'ibu', 'ebc'] as const).map(k => {
    const [a, b] = st[k], off = s[k] < a ? a - s[k] : s[k] > b ? s[k] - b : 0
    return { k, ok: off === 0, score: Math.exp(-2 * off / ((b - a) || 1)) }
  })
  return { score: parts.reduce((x, p) => x * p.score, 1) ** (1 / parts.length), parts }
}

/* ---------- Calibración con lotes reales ---------- */
export interface Measured { og?: number | null; fg?: number | null }
export function calibrate(batches: { recipe: Recipe; measured: Measured }[]) {
  const effs: number[] = [], atts: number[] = []
  for (const b of batches) {
    const s = simulate(b.recipe)
    if (b.measured.og && b.measured.og > 1.005) {
      effs.push((b.measured.og - 1) / (s.og - 1))
      if (b.measured.fg) atts.push(((b.measured.og - b.measured.fg) / (b.measured.og - 1)) / s.attenuation)
    }
  }
  // Con pocos lotes se corrige solo una parte de la desviación
  const shrink = (xs: number[]) => xs.length ? 1 + (xs.reduce((a, b) => a + b, 0) / xs.length - 1) * xs.length / (xs.length + 1) : 1
  return { eff: clamp(shrink(effs), 0.6, 1.4), att: clamp(shrink(atts), 0.7, 1.3), ibu: 1, evap: 1, n: effs.length }
}
