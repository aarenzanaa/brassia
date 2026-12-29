import { FERMENTABLES, HOPS, YEASTS } from './data'
import { ibuBrau } from './legacy'
import { NO_TUNING, simulate } from './simulate'
import type { Datos, Elemento, Receta, TipoCerveza } from './tables'
import type { Equipment, Fermentable, GrainGroup, Hop, HopAroma, Recipe, Style, Tuning, Yeast } from './types'

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const n0 = (x: number | null | undefined) => x ?? 0
const plain = (s: string | null) => (s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const AZUCAR = 28 // «Azúcar blanca», la que se usa al embotellar
export const VACIO = 23 // casilla en blanco de los lúpulos

/* ---------- Fórmulas originales de la base de Access ---------- */
export const platoBrau = (densidad: number) => 259 - 259000 / densidad
export const gradoBrau = (di: number, df: number) => (di - df) / 7.45
/** Densidad corregida por temperatura con la tabla «Corrección densidad» */
export function corregir(d: Datos, densidad: number | null, temperatura: number | null) {
  if (!densidad) return null
  const x = temperatura === null ? undefined : d.correccion_densidad.find(r => r.id === Math.round(temperatura))
  return densidad + 1000 * n0(x?.correccion)
}
export function co2Propio(d: Datos, t: number) {
  const xs = d.co2_propio.filter(x => x.temperatura !== null && x.co2 !== null).sort((a, b) => a.temperatura! - b.temperatura!)
  if (!xs.length) return 1.57 * 0.97 ** t
  if (t <= xs[0].temperatura!) return xs[0].co2!
  for (let i = 1; i < xs.length; i++) if (t <= xs[i].temperatura!) { const a = xs[i - 1], b = xs[i]; return a.co2! + (b.co2! - a.co2!) * (t - a.temperatura!) / (b.temperatura! - a.temperatura!) }
  return xs.at(-1)!.co2!
}
/** g/L de azúcar o dextrosa para llegar a un volumen de CO2 */
export const azucarEmbotellado = (d: Datos, objetivo: number, t: number, dextrosa = false) => Math.max(0, objetivo - co2Propio(d, t)) * 4 * (dextrosa ? 1.15 : 1)
/** Suma los pasos de un punto de «Ajuste densidad»: azúcar para subir o agua para bajar, por litro */
export function ajusteDensidad(d: Datos, inicial: number, final: number) {
  const sube = final > inicial, k = sube ? 'azucar' : 'agua', rows = d.ajuste_densidad.filter(r => r.densidad !== null && (sube ? r.densidad! >= inicial && r.densidad! < final : r.densidad! <= inicial && r.densidad! > final))
  return { tipo: k as 'azucar' | 'agua', total: rows.reduce((s, r) => s + n0(r[k]), 0), completo: rows.length === Math.abs(final - inicial) }
}
/** Primera agua del macerado y escalones por infusión */
export const aguaEmpaste = (relacion: number, objetivo: number, grano: number, perdida: number) => (objetivo - grano) * 0.417 / relacion + objetivo + perdida
export const aguaEscalon = (volumen: number, desde: number, hasta: number, agua: number) => agua > hasta ? volumen * (hasta - (desde - 1)) / (agua - hasta) : Infinity

/* ---------- Almacén y costes ---------- */
export interface Existencia { id: number; comprado: number; gastado: number; ajuste: number; quedan: number; ultima: string | null; precio: number }
/** kg para maltas y azúcares, g para lúpulos, sobres para levaduras */
export function existencias(d: Datos): Map<number, Existencia> {
  const out = new Map<number, Existencia>()
  for (const e of d.elementos) {
    const buys = d.compras.filter(c => c.elemento === e.id).sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? '') || b.id - a.id)
    const real = buys.filter(c => c.fecha !== '2010-01-01'), k = e.tipo === 1 ? 1000 : 1
    const comprado = real.reduce((s, c) => s + n0(c.cantidad), 0) * k
    const gastado = d.ingredientes.filter(i => i.ingrediente === e.id).reduce((s, i) => s + n0(i.cantidad), 0) / (e.tipo === 0 ? 1000 : 1)
    const last = buys.find(c => n0(c.cantidad) > 0), quedan = comprado + n0(e.regularizacion) - gastado
    out.set(e.id, { id: e.id, comprado, gastado, ajuste: n0(e.regularizacion), quedan: Math.abs(quedan) < 0.01 ? 0 : quedan, ultima: real[0]?.fecha ?? null, precio: last ? n0(last.precio) / last.cantidad! : 0 })
  }
  return out
}
export function existenciasQuimicos(d: Datos): Map<number, Existencia> {
  return new Map(d.quimicos.map(q => {
    const buys = d.compras_quimico.filter(c => c.quimico === q.id).sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? '')), last = buys.find(c => n0(c.cantidad) > 0)
    const comprado = buys.reduce((s, c) => s + n0(c.cantidad), 0), gastado = d.quimicos_receta.filter(r => r.quimico === q.id).reduce((s, r) => s + n0(r.cantidad), 0)
    return [q.id, { id: q.id, comprado, gastado, ajuste: n0(q.regularizacion), quedan: comprado - gastado + n0(q.regularizacion), ultima: buys[0]?.fecha ?? null, precio: last ? n0(last.precio) / last.cantidad! : 0 }]
  }))
}
/** Coste de una cantidad en las unidades de la tabla Ingredientes (g, o sobres si es levadura) */
export const costeDe = (e: Elemento | undefined, x: Existencia | undefined, cantidad: number) => !e || !x ? 0 : e.tipo === 2 ? cantidad * x.precio : cantidad / 1000 * x.precio

/** Todo lo que la ficha de una elaboración calcula en la base de Access */
export function ficha(d: Datos, r: Receta) {
  const el = (id: number | null) => d.elementos.find(e => e.id === id), paso = (id: number | null) => d.pasos.find(p => p.id === id)
  const ing = d.ingredientes.filter(i => i.receta === r.id).sort((a, b) => a.id - b.id)
  const grano = ing.filter(i => i.paso === null && el(i.ingrediente)?.tipo === 0 && i.ingrediente !== AZUCAR), azucar = ing.filter(i => i.paso === null && i.ingrediente === AZUCAR)
  const coccion = ing.filter(i => paso(i.paso)?.coccion), fermentado = ing.filter(i => paso(i.paso)?.fermentado)
  const maceracion = d.maceracion.filter(m => m.receta === r.id).sort((a, b) => a.id - b.id), filtrado = d.filtrado.filter(m => m.receta === r.id).sort((a, b) => a.id - b.id), quimicos = d.quimicos_receta.filter(q => q.receta === r.id)
  const di = corregir(d, r.densidad_caliente, r.temperatura), df = corregir(d, r.densidad_final, r.temperatura2)
  const embotellado = n0(r.botella33) * 0.33 + n0(r.botella50) * 0.5 + n0(r.botella75) * 0.75
  const antes = r.densidad_antes && r.densidad_antes > 1000 && r.densidad_antes < 1200 ? r.densidad_antes : null
  const kg = grano.reduce((s, i) => s + n0(i.cantidad), 0) / 1000
  const extracto = antes && r.litros_antes ? platoBrau(antes) * antes / 100000 * r.litros_antes : null
  const potencial = grano.reduce((s, i) => { const p = el(i.ingrediente)?.extraccion_potencial; return s + n0(i.cantidad) / 1000 * (p ? (100 - (p - 1000)) / 100 : 0) }, 0)
  const ibu = coccion.reduce((s, i) => { const e = el(i.ingrediente); return s + (e?.tipo === 1 ? ibuBrau(n0(i.cantidad), n0(e.alpha), n0(i.tiempo), Boolean(e.pellet), n0(r.litros_antes)) : 0) }, 0)
  const mcu = [...grano, ...coccion].reduce((s, i) => { const e = el(i.ingrediente); return s + (e?.tipo === 0 ? n0(e.color) / 1.97 * n0(i.cantidad) / 1000 * 2.20458553791887 : 0) }, 0)
  const litrosColor = r.litros_despues || (r.litros_antes ? r.litros_antes * 0.83 : 0)
  const ebc = mcu && litrosColor ? 1.4922 * (mcu / (litrosColor / 3.785)) ** 0.6859 * 1.97 : null
  const costes = {
    maltas: grano.reduce((s, i) => s + n0(i.coste), 0), lupulos: coccion.reduce((s, i) => s + n0(i.coste), 0), fermentacion: fermentado.reduce((s, i) => s + n0(i.coste), 0), azucar: azucar.reduce((s, i) => s + n0(i.coste), 0),
    otros: quimicos.reduce((s, q) => s + n0(q.coste), 0), agua: n0(r.agua) * n0(r.precio_agua), luz: n0(r.luz) * n0(r.precio_kw)
  }
  const total = Object.values(costes).reduce((a, b) => a + b, 0)
  return {
    grano, azucar, coccion, fermentado, maceracion, filtrado, quimicos, kg, di, df, grado: di && df ? gradoBrau(di, df) : null, embotellado,
    atenuacion: di && df && di > 1000 ? (di - df) / (di - 1000) : null, atenuacionReal: di && df ? 0.8192 * (platoBrau(di) - platoBrau(df)) / platoBrau(di) : null,
    extracto, aprovechamiento: extracto && kg ? extracto / kg : null, extraccion: extracto && potencial ? extracto / potencial : null, ibu, ebc, costes, total, porLitro: embotellado ? total / embotellado : null,
    levadura: fermentado.map(i => el(i.ingrediente)).find(e => e?.tipo === 2) ?? null, dias: fermentado.reduce((s, i) => s + (el(i.ingrediente)?.tipo === 2 || i.tiempo2 ? n0(i.tiempo2) : 0), 0)
  }
}
export type Ficha = ReturnType<typeof ficha>

/* ---------- De la base de datos al simulador ---------- */
const grupo = (e: Elemento): GrainGroup => {
  const s = plain(e.nombre), color = n0(e.color)
  if (/azucar|candy|candi|miel|lactosa|dextrosa/.test(s) || plain(e.forma).includes('azucar')) return 'azucar'
  if (/extracto/.test(s) || plain(e.forma).includes('extracto')) return 'extracto'
  if (/copos|avena/.test(s)) return 'copos'
  if (/cascarilla/.test(s)) return 'cascarilla'
  if (/cafe|choco|black|roast|carafa|tostad|biscuit|negra/.test(s) || color > 250) return 'tostada'
  if (/cara|crystal|melan|abbey|arome|special/.test(s) || color >= 35) return 'caramelo'
  return 'base'
}
export function toFermentable(e: Elemento, precio: number): Fermentable {
  const g = grupo(e), s = plain(e.nombre), ebc = n0(e.color), pct = n0(e.extraccion_porcentaje), pot = n0(e.extraccion_potencial)
  const y = g === 'azucar' ? 1 : pct > 0 ? pct / 100 : pot > 1000 ? (pot - 1000) / 46.2 : 0.78
  const like = FERMENTABLES.find(f => f.group === g && Math.abs(f.ebc - ebc) < ebc * 0.6 + 4) ?? FERMENTABLES.find(f => f.group === g)!
  return { id: 'e' + e.id, name: [e.nombre ?? 'Sin nombre', e.marca && g !== 'azucar' ? `(${e.marca})` : ''].join(' ').trim(), group: g, yield: clamp(y, 0, 1), moisture: g === 'azucar' ? 0 : 0.04, ebc, dp: g === 'base' ? clamp(120 - ebc * 4, 45, 110) : g === 'caramelo' && ebc < 60 && /melan|abbey|arome/.test(s) ? 20 : 0, ferm: g === 'azucar' ? 1 : like.ferm, density: /trigo|wheat/.test(s) ? 0.68 : like.density, price: precio }
}
const AROMA: [keyof HopAroma, RegExp, number][] = [['citrico', /citric|limon|mandarina|pomelo/, 7], ['tropical', /pasion|pina|tropical|mango|afrutad|fruta/, 5], ['floral', /floral|dulce/, 7], ['herbal', /herbal|especiad|picante|noble|tradicional|clasico/, 7], ['resina', /resin|pino|altos alpha/, 5]]
export function toHop(e: Elemento, precio: number): Hop {
  const s = plain(e.nombre), known = HOPS.find(h => { const k = plain(h.name); return s.includes(k) || k.includes(s) || (k.split(' ')[0].length > 4 && s.startsWith(k.split(' ')[0]) && !s.includes('blanc') && !s.includes('tradition')) }), t = plain(e.caracteristicas)
  const aroma = known?.aroma ?? AROMA.reduce((a, [k, re, v]) => ({ ...a, [k]: re.test(t) || re.test(s) ? v : 1 }), {} as HopAroma)
  return { id: 'e' + e.id, name: e.nombre ?? 'Sin nombre', alpha: n0(e.alpha), oil: known?.oil ?? clamp(0.6 + n0(e.alpha) * 0.09, 0.5, 2.5), aroma, price: precio }
}
/** Datos de ficha técnica de las cepas de la base que no están en el catálogo general */
const CEPAS: [RegExp, Partial<Yeast>][] = [
  [/nottingham/, { attenuation: .8, tMin: 10, tMax: 22, floc: .85, tolerance: 14, esters: .2, phenols: 0 }], [/us-?05/, { attenuation: .79, tMin: 15, tMax: 24, floc: .5, tolerance: 11, esters: .22, phenols: 0 }], [/s-?04/, { attenuation: .75, tMin: 15, tMax: 22, floc: .9, tolerance: 10, esters: .5, phenols: 0 }],
  [/wb-?06/, { attenuation: .86, tMin: 18, tMax: 26, floc: .15, tolerance: 11, esters: .6, phenols: .6 }], [/s-?33/, { attenuation: .7, tMin: 15, tMax: 24, floc: .4, tolerance: 11, esters: .5, phenols: .1 }], [/munich classic/, { attenuation: .78, tMin: 17, tMax: 25, floc: .2, tolerance: 11, esters: .85, phenols: .7 }],
  [/m31|tripel/, { attenuation: .85, tMin: 18, tMax: 28, floc: .4, tolerance: 13, esters: .75, phenols: .5 }], [/windsor/, { attenuation: .7, tMin: 15, tMax: 22, floc: .3, tolerance: 10, esters: .6, phenols: 0 }], [/abbaye/, { attenuation: .8, tMin: 17, tMax: 25, floc: .5, tolerance: 14, esters: .75, phenols: .4 }],
  [/be-?256/, { attenuation: .84, tMin: 17, tMax: 26, floc: .8, tolerance: 12, esters: .7, phenols: .15 }], [/verdant/, { attenuation: .77, tMin: 18, tMax: 23, floc: .5, tolerance: 10, esters: .65, phenols: 0 }], [/london/, { attenuation: .69, tMin: 18, tMax: 22, floc: .4, tolerance: 12, esters: .5, phenols: 0 }], [/t-?58/, { attenuation: .72, tMin: 18, tMax: 26, floc: .4, tolerance: 11, esters: .7, phenols: .6 }]]
export function toYeast(e: Elemento, precio: number): Yeast {
  const s = plain(e.nombre), known = CEPAS.find(([re]) => re.test(s))?.[1] ?? YEASTS.find(y => s.includes(plain(y.name).split(' ').at(-1)!)) ?? {}
  return { id: 'e' + e.id, name: e.nombre ?? 'Sin nombre', kind: /w-?34|s-?189|lager/.test(s) ? 'lager' : 'ale', attenuation: .77, tMin: 16, tMax: 24, floc: .5, tolerance: 11, esters: .4, phenols: 0, ...known, unit: 'sobre', cells: 172, price: precio } as Yeast
}
export function catalogo(d: Datos) {
  const x = existencias(d), p = (e: Elemento) => x.get(e.id)?.precio ?? 0, by = (t: number) => d.elementos.filter(e => e.tipo === t && e.nombre && e.id !== VACIO).sort((a, b) => a.nombre!.localeCompare(b.nombre!, 'es'))
  return { fermentables: by(0).map(e => toFermentable(e, p(e))), hops: by(1).map(e => toHop(e, p(e))), yeasts: by(2).map(e => toYeast(e, p(e))) }
}
export const toStyle = (t: TipoCerveza): Style => { const r = (a: number | null, b: number | null, k = 1): [number, number] => [n0(a) / k, Math.max(n0(a), n0(b)) / k]; return { id: 't' + t.id, name: t.nombre ?? '', og: r(t.di_min, t.di_max, 1000), fg: r(t.df_min, t.df_max, 1000), abv: r(t.grado_min, t.grado_max), ibu: r(t.ibu_min, t.ibu_max), ebc: r(t.color_min, t.color_max) } }

const mins = (h: string | null) => h ? Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) : null
const median = (xs: number[]) => { const a = [...xs].sort((p, q) => p - q); return a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2 : 0 }
export function minutosHervido(d: Datos, r: Receta) {
  const c = d.ingredientes.filter(i => i.receta === r.id), a = mins(c.find(i => i.paso === 14)?.hora ?? null), b = mins(c.find(i => i.paso === 21)?.hora ?? null)
  const longest = Math.max(0, ...c.filter(i => d.pasos.find(p => p.id === i.paso)?.coccion).map(i => n0(i.tiempo)))
  const span = a !== null && b !== null ? (b - a + 1440) % 1440 : 0
  return span >= longest && span >= 30 && span <= 200 ? span : longest || 60
}
/** Evaporación, rodaje y tamaños que se deducen de las elaboraciones. La tolva y los rodillos no están en la base de Access. */
export function equipoDe(d: Datos, tolva = 7): Equipment {
  const ev = d.recetas.filter(r => r.litros_antes && r.litros_despues && r.litros_antes > r.litros_despues + 1).map(r => (r.litros_antes! - r.litros_despues! / 0.96) / (minutosHervido(d, r) / 60)).filter(x => x > 0.3 && x < 10)
  const max = Math.max(25, ...d.recetas.map(r => n0(r.litros_antes))), maxL = Math.max(20, ...d.recetas.map(r => n0(r.litros_despues)))
  return { id: 'mi-equipo', name: 'Mi equipo', hopperL: tolva, rollerLength: 12.7, rollerDiameter: 3.8, rpm: 180, mashTunL: 36, mashTunDiameter: 36, deadSpace: 1, kettleL: Math.ceil(max / 0.9), evaporation: Math.round(median(ev) * 10) / 10 || 3, kettleLoss: 0, kettlePower: 2.8, fermenterL: Math.ceil(maxL * 1.2), tempControl: true, altitude: 650, efficiency: .93 }
}
export function toRecipe(d: Datos, r: Receta, equipment: Equipment, cat = catalogo(d)): Recipe {
  const f = ficha(d, r), g = (id: number | null) => 'e' + id
  const grains = [...f.grano, ...f.coccion.filter(i => d.elementos.find(e => e.id === i.ingrediente)?.tipo === 0)].flatMap(i => { const item = cat.fermentables.find(x => x.id === g(i.ingrediente)); return item && i.cantidad ? [{ item, kg: i.cantidad / 1000 }] : [] })
  const boil = minutosHervido(d, r)
  const hops = [...f.coccion, ...f.fermentado].flatMap(i => { const item = cat.hops.find(x => x.id === g(i.ingrediente)); if (!item || !i.cantidad) return []; const dry = f.fermentado.includes(i); return [{ item, g: i.cantidad, use: dry ? 'dry-hop' as const : 'hervido' as const, min: dry ? 0 : Math.min(n0(i.tiempo), boil), form: d.elementos.find(e => e.id === i.ingrediente)?.pellet ? 'pellet' as const : 'flor' as const }] })
  const packs = f.fermentado.filter(i => d.elementos.find(e => e.id === i.ingrediente)?.tipo === 2), yeast = cat.yeasts.find(y => y.id === g(packs[0]?.ingrediente ?? null)) ?? cat.yeasts[0] ?? YEASTS[0]
  const steps = f.maceracion.filter(m => m.macerador && m.tiempo).map(m => ({ temp: clamp(m.macerador!, 20, 85), min: clamp(m.tiempo!, 1, 240) })).slice(0, 8)
  const water = f.maceracion.reduce((s, m) => s + n0(m.volumen), 0), kg = grains.filter(x => x.item.group !== 'azucar').reduce((s, x) => s + x.kg, 0)
  const washed = f.filtrado.some(x => /lavado/i.test(d.pasos.find(p => p.id === x.paso)?.nombre ?? '') && n0(x.litros) > 0)
  const batchL = r.litros_despues || (r.litros_antes ? Math.max(1, (r.litros_antes - equipment.evaporation * boil / 60) * 0.96) : 20), vols = Number((r.carbonatacion ?? '').replace(',', '.')), sugar = f.azucar.reduce((s, i) => s + n0(i.cantidad), 0), t = d.tipos_cerveza.find(x => x.id === r.tipo)
  const guess = vols > 1 && vols < 5 ? vols : sugar && batchL ? clamp(co2Propio(d, n0(r.temperatura2) || 20) + sugar / (f.embotellado || batchL) / 4, 1.2, 4.5) : t ? (n0(t.carbonatacion_min) + n0(t.carbonatacion_max)) / 2 || 2.4 : 2.4
  return {
    name: r.nombre ?? 'Sin nombre', styleId: t ? 't' + t.id : 't1', batchL, grains, hops, yeast: { item: yeast, amount: Math.max(1, packs.reduce((s, i) => s + n0(i.cantidad), 0)), viability: 95 },
    mill: { gap: equipment.gap ?? 1.2 }, mash: { ratio: kg && water ? clamp(water / kg, 1, 10) : 3, sparge: washed ? 'lotes' : 'ninguno', grainTemp: 18, steps: steps.length ? steps : [{ temp: 67, min: 60 }] },
    water: { id: 'madrid', name: 'Agua blanda, aproximada', ca: 12, mg: 3, na: 8, cl: 10, so4: 12, hco3: 40 }, salts: { gypsum: 0, cacl: 0, lactic: 0 }, boil: { min: boil, wpTemp: 80, wpMin: 0 },
    ferm: { ambient: 20, steps: [{ temp: 19, days: clamp(Math.round(f.dias) || 10, 1, 60) }], condTemp: 15, condDays: 2 }, pack: { method: 'botella', vols: Math.round(guess * 10) / 10, sugar: 'sacarosa', tempC: 6, weeks: 4 }, equipment, ibuMethod: 'brau'
  }
}

/** Lo que cuestan agua, luz, limpieza y chapas en una elaboración normal: la mediana de las 10 últimas */
export const gastosFijos = (d: Datos) => median([...d.recetas].sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? '')).slice(0, 10).map(r => { const c = ficha(d, r).costes; return c.otros + c.agua + c.luz }).filter(x => x > 0))
/* ---------- Aprender de las elaboraciones ---------- */
export interface Aprendido extends Tuning { n: number; nAtt: number; porLevadura: Record<string, { att: number; n: number }>; error: { di: number; df: number; grado: number; n: number; /** distancia que cubre 8 de cada 10 elaboraciones */ p80: { di: number; df: number; grado: number } } | null }
interface Obs { id: number; fecha: string; yeast: string; eff: number; att: number | null; recipe: Recipe; di: number; df: number | null }
/** Media robusta: la mediana, encogida hacia el valor de partida si hay pocos datos */
const robust = (xs: number[], prior: number, k: number) => { if (!xs.length) return prior; return prior + (median(xs) - prior) * xs.length / (xs.length + k) }
export function observaciones(d: Datos, equipment: Equipment): Obs[] {
  const cat = catalogo(d)
  return d.recetas.flatMap(r => {
    const f = ficha(d, r)
    if (!f.di || f.di < 1020 || !f.kg || !r.litros_despues) return []
    const recipe = toRecipe(d, r, equipment, cat), s = simulate(recipe), att = f.df && f.df < f.di ? (f.di - f.df) / (f.di - 1000) / s.attenuation : null
    return [{ id: r.id, fecha: r.fecha ?? '', yeast: recipe.yeast.item.id, eff: (f.di - 1000) / ((s.og - 1) * 1000), att, recipe, di: f.di, df: f.df }]
  })
}
function learn(obs: Obs[]): Omit<Aprendido, 'error'> {
  const recent = [...obs].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 20), atts = obs.flatMap(o => o.att === null ? [] : [o.att]), all = clamp(robust(atts, 1, 2), 0.6, 1.4)
  const porLevadura: Aprendido['porLevadura'] = {}
  for (const y of new Set(obs.map(o => o.yeast))) { const xs = obs.filter(o => o.yeast === y && o.att !== null).map(o => o.att!); if (xs.length) porLevadura[y] = { att: clamp(robust(xs, all, 3), 0.6, 1.4), n: xs.length } }
  return { ...NO_TUNING, eff: clamp(robust(recent.map(o => o.eff), 1, 2), 0.5, 1.4), att: all, n: obs.length, nAtt: atts.length, porLevadura }
}
export const ajustePara = (a: Aprendido, yeastId: string): Tuning => ({ eff: a.eff, att: a.porLevadura[yeastId]?.att ?? a.att, ibu: a.ibu, evap: a.evap })
/** Aprende de todas y mide el error dejando fuera cada elaboración al predecirla */
export function aprender(d: Datos, equipment: Equipment): Aprendido {
  const obs = observaciones(d, equipment), base = learn(obs)
  if (obs.length < 4) return { ...base, error: null }
  const e = obs.map(o => { const s = simulate(o.recipe, ajustePara({ ...learn(obs.filter(x => x !== o)), error: null }, o.yeast)); return { di: Math.abs(s.og * 1000 - o.di), df: o.df ? Math.abs(s.fg * 1000 - o.df) : null, grado: o.df ? Math.abs(gradoBrau(s.og * 1000, s.fg * 1000) - gradoBrau(o.di, o.df)) : null } })
  const mean = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }
  const p80 = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x !== null).sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.ceil((v.length + 1) * 0.8) - 1)] : 0 }
  return { ...base, error: { di: mean(e.map(x => x.di)), df: mean(e.map(x => x.df)), grado: mean(e.map(x => x.grado)), n: obs.length, p80: { di: p80(e.map(x => x.di)), df: p80(e.map(x => x.df)), grado: p80(e.map(x => x.grado)) } } }
}
