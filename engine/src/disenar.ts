import { fitTargets, styleMatch, tidy } from './predict'
import { NO_TUNING, simulate, type Result } from './simulate'
import type { Fermentable, Hop, HopLine, Recipe, Style, Tuning, Yeast } from './types'
export interface Pedido { style: Style; abv: number; ibu: number; ebc: number; litros: number; /** usar solo lo que hay en el almacén */ soloTengo: boolean }
export interface Despensa { fermentables: Fermentable[]; hops: Hop[]; yeasts: Yeast[]; /** kg de malta, g de lúpulo o sobres que quedan */ hay: (id: string) => number }
export interface Propuesta { recipe: Recipe; result: Result; faltan: { nombre: string; cuanto: number; unidad: 'kg' | 'g' | 'sobres' }[]; acierto: number; /** en qué se aparta de lo pedido */ pegas: string[] }
type Caracter = 'lupulada' | 'trigo' | 'belga' | 'lager' | 'negra' | 'limpia'
const caracter = (n: string): Caracter => /weiz|weiss|wheat|wit|dunkelw|roggen/i.test(n) ? 'trigo' : /belg|tripel|dubbel|saison|abbey|garde|trappist/i.test(n) ? 'belga' : /ipa|pale ale|apa|hazy/i.test(n) ? 'lupulada' : /pils|lager|helles|bock|dunkel|schwarz|m[äa]rzen|oktober|dortmund|vienna/i.test(n) ? 'lager' : /stout|porter/i.test(n) ? 'negra' : 'limpia'
/** Cuánto le va una levadura a un carácter, de 0 a 1 */
function levadura(y: Yeast, c: Caracter, abv: number) {
  const base = c === 'trigo' || c === 'belga' ? (y.phenols + y.esters) / 1.5 * (c === 'belga' && y.attenuation > .77 ? 1.15 : 1) : c === 'lager' ? (y.kind === 'lager' ? 1 : .55 - y.esters * .5 - y.phenols) : .8 - y.phenols - Math.abs(y.esters - (c === 'negra' ? .4 : .25)) * .5 - (y.kind === 'lager' ? .5 : 0)
  return base - (y.tolerance < abv + .5 ? .6 : 0)
}
/** Busca, entre lo que hay, las recetas que mejor cumplen lo pedido */
export function disenar(p: Pedido, d: Despensa, base: Recipe, ajuste: (levadura: string) => Tuning = () => NO_TUNING, n = 3): Propuesta[] {
  const c = caracter(p.style.name), tengo = (id: string) => Math.max(0, d.hay(id)), ok = (id: string, min: number) => !p.soloTengo || tengo(id) >= min
  const malts = d.fermentables.filter(f => f.yield > 0.4 && ok(f.id, .05)), bases = malts.filter(f => f.group === 'base' && ok(f.id, 1)).sort((a, b) => (tengo(b.id) > 1 ? 1 : 0) - (tengo(a.id) > 1 ? 1 : 0) || Math.abs(a.ebc - 5) - Math.abs(b.ebc - 5)).slice(0, 7)
  const trigos = bases.filter(f => /trigo|wheat|weiz/i.test(f.name)), claras = bases.filter(f => !/trigo|wheat|weiz|centeno|ahumad/i.test(f.name)), extra = malts.filter(f => f.group === 'caramelo' || (f.group === 'tostada' && (p.ebc >= 28 || f.ebc < 120)) || f.group === 'copos').sort((a, b) => tengo(b.id) - tengo(a.id)).slice(0, 12)
  const yeasts = d.yeasts.filter(y => ok(y.id, 1)).map(y => ({ y, v: levadura(y, c, p.abv) + (tengo(y.id) >= 1 ? .25 : 0) })).sort((a, b) => b.v - a.v).filter((x, i, xs) => !i || xs[0].v - x.v < .2).slice(0, 2)
  const hops = d.hops.filter(h => h.alpha > 0 && ok(h.id, 5)), amargo = [...hops].sort((a, b) => (Math.min(b.alpha, 14) + (tengo(b.id) > 20 ? 6 : 0)) - (Math.min(a.alpha, 14) + (tengo(a.id) > 20 ? 6 : 0)))[0]
  const gusto = (h: Hop) => (c === 'lupulada' ? h.aroma.citrico + h.aroma.tropical + h.aroma.resina * .6 : h.aroma.floral + h.aroma.herbal) + (tengo(h.id) > 20 ? 5 : 0), fino = [...hops].filter(h => h !== amargo).sort((a, b) => gusto(b) - gusto(a))[0] ?? amargo, primero = p.ibu < 22 && fino ? fino : amargo, azucar = c === 'belga' && p.abv >= 7.5 ? d.fermentables.find(f => /az[uú]car blanc/i.test(f.name)) : undefined
  const principal = (claras.length ? claras : bases).filter((f, _, xs) => f.ebc < 11 || p.ebc > 34 || !xs.some(x => x.ebc < 11))
  if (!principal.length || !yeasts.length || !hops.length) return []
  const mezclas: [Fermentable, number][][] = []
  for (const b of principal.slice(0, 4)) for (const pre of c === 'trigo' && trigos.length ? trigos.map(t => [[t, .5]] as [Fermentable, number][]) : [[]] as [Fermentable, number][][]) {
    mezclas.push([[b, 1], ...pre])
    for (const e of extra) for (const q of e.group === 'tostada' ? [.01, .025, .045, .07, .1] : [.04, .08, .13]) { mezclas.push([[b, 1], ...pre, [e, q]]); for (const e2 of extra) if (e2.id > e.id && e2.group !== e.group) for (const q2 of e2.group === 'tostada' ? [.02, .06] : [.05, .1]) mezclas.push([[b, 1], ...pre, [e, q], [e2, q2]]) }
  }
  // Primera criba por color, con cuentas rápidas; solo las mejores pasan por el simulador
  const og = 1 + (p.style.fg[0] + p.style.fg[1]) / 2 - 1 + p.abv * 7.6 / 1000, criba = mezclas.map(m => {
    const resto = 1 - m.slice(1).reduce((s, x) => s + x[1], 0), partes = m.map(([x, q], i) => [x, i ? q : resto] as [Fermentable, number]), y = partes.reduce((s, [x, q]) => s + q * x.yield, 0), kg = (og - 1) * 1000 * p.litros / (384 * y * .78)
    const mcu = partes.reduce((s, [x, q]) => s + kg * q * 2.20462 * (x.ebc / 1.97 + .76) / 1.3546, 0) / (p.litros / 3.78541), ebc = 1.4922 * mcu ** .6859 * 1.97, sin = partes.reduce((s, [x, q]) => s + Math.max(0, kg * q - tengo(x.id)), 0)
    return { partes, kg, v: Math.abs(Math.log(ebc / p.ebc)) * 3 + (sin > .02 ? (p.soloTengo ? 50 : .6 + sin * .5) : 0) + (m.length - 1) * .12 + (tengo(m[0][0].id) < 1 ? .4 : 0) }
  }).sort((a, b) => a.v - b.v)
  const elegidas: typeof criba = []; for (const x of criba) { if (elegidas.length >= 9) break; const k = x.partes.map(q => q[0].id).sort().join(); if (!elegidas.some(e => e.partes.map(q => q[0].id).sort().join() === k)) elegidas.push(x) }
  const tarde = c === 'lupulada' ? .35 : c === 'limpia' ? .2 : c === 'lager' ? .15 : 0, out: Propuesta[] = []
  for (const [i, m] of elegidas.entries()) {
    const y = yeasts[Math.min(yeasts.length - 1, i % 3 === 2 ? 1 : 0)].y, temp = Math.min(y.tMax - 1, Math.max(y.tMin + 1, y.kind === 'lager' ? 12 : c === 'belga' ? 22 : 19)), dias = y.kind === 'lager' ? 16 : p.abv > 7.5 ? 14 : 10
    const g0 = p.ibu * p.litros / (primero.alpha * 2.4), tune = ajuste(y.id), lup: HopLine[] = [{ item: primero, g: Math.max(1, g0 * (1 - tarde)), use: 'hervido', min: 60, form: 'pellet' }]
    if (tarde && fino) { lup.push({ item: fino, g: Math.max(1, p.ibu * tarde * p.litros / (fino.alpha * 1)), use: 'hervido', min: 10, form: 'pellet' }); if (c === 'lupulada') lup.push({ item: fino, g: p.litros * 1.5, use: 'hervido', min: 0, form: 'pellet' }) }
    let r: Recipe = { ...base, name: `${p.style.name} a medida`, styleId: p.style.id, batchL: p.litros, grains: [...m.partes.map(([item, q]) => ({ item, kg: m.kg * q * (azucar ? .82 : 1) })), ...(azucar ? [{ item: azucar, kg: m.kg * .1 }] : [])], hops: lup, yeast: { item: y, amount: Math.max(1, Math.round(p.litros / 20 * (y.kind === 'lager' || p.abv > 7.5 ? 2 : 1))), viability: 95 }, mash: { ...base.mash, ratio: 3, sparge: 'lotes', steps: [{ temp: 66, min: 60 }] }, boil: { ...base.boil, min: m.partes.some(([x, q]) => x.ebc < 4.5 && q > .5) ? 75 : 60, wpMin: 0 }, salts: { gypsum: 0, cacl: 0, lactic: 0 }, ferm: { ...base.ferm, steps: [{ temp, days: dias }] }, pack: { ...base.pack, vols: c === 'trigo' ? 3 : c === 'belga' ? 2.8 : c === 'negra' ? 2 : 2.4 } }
    const fgMeta = (p.style.fg[0] + p.style.fg[1]) / 2
    let mejor: { r: Recipe; s: Result; e: number } | null = null
    for (const t of [64, 66, 68]) { const q = tidy(fitTargets({ ...r, mash: { ...r.mash, steps: [{ temp: t, min: 60 }] } }, { abv: p.abv, ibu: p.ibu }, tune)), s = simulate(q, tune), e = Math.abs(s.fg - fgMeta); if (!mejor || e < mejor.e) mejor = { r: q, s, e } }
    r = mejor!.r; const s = mejor!.s, need = new Map<string, { nombre: string; q: number; unidad: 'kg' | 'g' | 'sobres' }>(), sum = (id: string, nombre: string, q: number, unidad: 'kg' | 'g' | 'sobres') => need.set(id, { nombre, unidad, q: (need.get(id)?.q ?? 0) + q })
    r.grains.forEach(g => sum(g.item.id, g.item.name, g.kg, 'kg')); r.hops.forEach(h => sum(h.item.id, h.item.name, h.g, 'g')); sum(y.id, y.name, r.yeast.amount, 'sobres')
    const faltan = [...need].flatMap(([id, x]) => { const f = x.q - tengo(id); return f > (x.unidad === 'kg' ? .02 : .5) ? [{ nombre: x.nombre, cuanto: f, unidad: x.unidad }] : [] })
    const lejos = Math.abs(s.abv - p.abv) / 1 + Math.abs(s.ibu - p.ibu) / 12 + Math.abs(Math.log((s.ebc || 1) / p.ebc)) * 1.5, acierto = styleMatch(s, p.style).score * Math.exp(-lejos * .5)
    const pegas = [...(s.ebc < p.ebc * .7 ? ['Más clara de lo que pides.'] : s.ebc > p.ebc * 1.4 ? ['Más oscura de lo que pides.'] : []), ...(yeasts.find(q => q.y === y)!.v - (tengo(y.id) >= 1 ? .25 : 0) < .45 ? [y.phenols > .3 ? `${y.name} dará un toque especiado que no es de este estilo.` : `${y.name} no es la levadura más propia de este estilo.`] : []), ...s.notices.filter(q => q.level === 'peligro').map(q => q.text)].slice(0, 2)
    out.push({ recipe: r, result: s, faltan, acierto: acierto * .85 ** pegas.length, pegas })
  }
  const orden = out.sort((a, b) => (b.acierto - b.faltan.length * .15) - (a.acierto - a.faltan.length * .15))
  return orden.filter(x => !p.soloTengo || !x.faltan.length).slice(0, n)
}
