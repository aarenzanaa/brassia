import { AZUCAR, VACIO, catalogo, equipoDe } from './brau'
import { aCuaderno } from './cuaderno'
import { FERMENTABLES, HOPS, STYLES, WATERS, YEASTS } from './data'
import { NO_TUNING, simulate } from './simulate'
import type { Datos, Elemento, Receta } from './tables'
import type { HopLine, Recipe } from './types'
const r2 = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d, F = (c: number) => { const t = c * 1.8 + 32; return 1.00130346 - 0.000134722124 * t + 0.00000204052596 * t ** 2 - 0.00000000232820948 * t ** 3 }
const PASOS = ['Mezcla', 'Rampa 1', 'Rampa 2', 'Rampa 3', 'Rampa 4', 'Rampa 5', 'Mosto 1', 'Lavado 1', 'Mosto 2', 'Lavado 2', 'Mosto 3', 'Lavado 3', 'Mosto final', 'Inicio', 'Adición 1', 'Adición 2', 'Adición 3', 'Adición 4', 'Adición 5', 'Adición 6', 'Final', 'Fermentado 1', 'Fermentado 2', '', 'Dry hopping 1', 'Dry hopping 2', 'Mash out']
/** Lo imprescindible para empezar de cero: ingredientes corrientes sin existencias, estilos, pasos y tablas de cálculo */
export function basico(): Datos {
  const elementos: Elemento[] = [], compras: Datos['compras'] = []; let id = 0
  const add = (e: Partial<Elemento> & { nombre: string; tipo: number }, precio: number, fijo?: number) => { if (fijo === undefined) do id++; while (id === VACIO || id === AZUCAR); const k = fijo ?? id; elementos.push({ id: k, forma: null, extraccion_potencial: null, color: null, marca: null, extraccion_porcentaje: 0, adicionable: false, alpha: 0, pellet: false, caracteristicas: null, regulacion: 0, regularizacion: 0, ...e }); if (precio) compras.push({ id: compras.length + 1, elemento: k, cantidad: 1, precio, fecha: '2010-01-01' }) }
  for (const f of FERMENTABLES.filter(f => !['azucar', 'extracto'].includes(f.group))) add({ nombre: f.name, tipo: 0, color: f.ebc, extraccion_potencial: Math.round(1000 + f.yield * 46.2), extraccion_porcentaje: r2(f.yield * 100) }, f.price)
  for (const h of HOPS) add({ nombre: h.name, tipo: 1, alpha: h.alpha, pellet: true }, h.price)
  for (const y of YEASTS.filter(y => y.unit === 'g')) add({ nombre: y.name, tipo: 2 }, r2(y.price * 11.5))
  add({ nombre: ' ', tipo: 1 }, 0, VACIO); add({ nombre: 'Azúcar blanca', tipo: 0, color: 0, extraccion_potencial: 1046, extraccion_porcentaje: 100, adicionable: true }, 1.3, AZUCAR)
  const vol = (n: string): [number, number] => /weiz|wit|tripel|dubbel|saison/i.test(n) ? [2.6, 3.4] : /stout|bitter|porter/i.test(n) ? [1.6, 2.3] : [2.2, 2.7]
  return {
    elementos: elementos.sort((a, b) => a.id - b.id), compras, quimicos: ['Chapas', 'Desinfectante', 'Limpiador', 'Clarificante'].map((nombre, i) => ({ id: i + 1, nombre, caracteristicas: null, regularizacion: 0 })), compras_quimico: [],
    pasos: PASOS.flatMap((nombre, i) => nombre ? [{ id: i + 1, nombre, macerado: i < 6 || i === 26, filtrado: i > 5 && i < 13, coccion: i > 12 && i < 21, fermentado: i > 20 && i < 26 }] : []),
    tipos_cerveza: STYLES.map((s, i) => ({ id: i + 1, nombre: s.name, di_min: Math.round(s.og[0] * 1000), di_max: Math.round(s.og[1] * 1000), df_min: Math.round(s.fg[0] * 1000), df_max: Math.round(s.fg[1] * 1000), ibu_min: s.ibu[0], ibu_max: s.ibu[1], color_min: s.ebc[0], color_max: s.ebc[1], grado_min: s.abv[0], grado_max: s.abv[1], carbonatacion_min: vol(s.name)[0], carbonatacion_max: vol(s.name)[1] })),
    recetas: [], ingredientes: [], maceracion: [], filtrado: [], quimicos_receta: [], catas: [], lecturas: [],
    correccion_densidad: Array.from({ length: 91 }, (_, t) => ({ id: t, correccion: r2(1.05 * (F(t) / F(20) - 1), 4) })), ajuste_densidad: Array.from({ length: 101 }, (_, i) => ({ id: i + 1, densidad: 1000 + i, azucar: 2.6, agua: i > 1 ? r2(i / (i - 1) - 1, 4) : null })),
    co2_propio: Array.from({ length: 31 }, (_, t) => ({ id: t + 1, temperatura: t, co2: r2(1.57 * 0.97 ** t) })), extraccion: [], configuracion: [{ id: 1, precio_agua: 0.4, precio_kw: 0.15, ruta_fotos: null, capacidad_hervir: null }]
  }
}
interface Muestra { nombre: string; estilo: string; hace: number; litros: number; malta: [string, number][]; lupulo: [string, number, number][]; levadura: string; macerado: number; temp: number; dias: number; hervir?: number; vols: number; desvio: [number, number]; catas?: [number, number, number, number, number, string, string][]; notas?: string }
const CERVEZAS: Muestra[] = [
  { nombre: 'Pale Ale del barrio', estilo: 'American Pale Ale', hace: 402, litros: 20, malta: [['Pale Ale', 4.3], ['Múnich', .4], ['Caramelo 30', .25]], lupulo: [['Magnum', 14, 60], ['Cascade', 25, 10], ['Cascade', 30, 0]], levadura: 'US-05', macerado: 67, temp: 19, dias: 10, vols: 2.4, desvio: [-3, 1], catas: [[70, 3, -1, 0, 0, 'Ana', 'Le falta aroma a lúpulo.']], notas: 'La primera con el molino nuevo.' },
  { nombre: 'Trigo de terraza', estilo: 'Weissbier', hace: 341, litros: 20, malta: [['Trigo malteado', 2.4], ['Pilsen', 2.1]], lupulo: [['Hallertau', 22, 60]], levadura: 'Munich Classic', macerado: 66, temp: 20, dias: 9, hervir: 75, vols: 3.1, desvio: [2, -1], catas: [[40, 5, 0, 0, 0, 'Ana', ''], [44, 4, 0, 0, 0, 'Luis', 'Nada, para repetir.']] },
  { nombre: 'Pale Ale del barrio', estilo: 'American Pale Ale', hace: 262, litros: 20, malta: [['Pale Ale', 4.4], ['Múnich', .4], ['Caramelo 30', .25]], lupulo: [['Magnum', 14, 60], ['Cascade', 25, 10], ['Citra', 45, 0]], levadura: 'US-05', macerado: 67, temp: 19, dias: 10, vols: 2.4, desvio: [1, 0], catas: [[45, 4, 0, 1, 0, 'Ana', 'Algo menos de amargor.'], [50, 4, 0, 0, 0, 'Luis', '']] },
  { nombre: 'Stout de sobremesa', estilo: 'Irish Stout', hace: 190, litros: 18, malta: [['Maris Otter', 3], ['Copos de avena', .5], ['Cebada tostada', .35]], lupulo: [['East Kent Goldings', 55, 60]], levadura: 'S-04', macerado: 67, temp: 18, dias: 9, vols: 2, desvio: [-2, 2], catas: [[60, 4, 0, 0, -1, 'Luis', 'Subir un poco el cuerpo.']] },
  { nombre: 'Tripel de domingo', estilo: 'Belgian Tripel', hace: 128, litros: 18, malta: [['Pilsen', 5.1], ['Carapils', .3], ['Azúcar blanca', .5]], lupulo: [['Perle', 26, 60], ['Saaz', 20, 10]], levadura: 'BE-256', macerado: 65, temp: 21, dias: 14, hervir: 75, vols: 2.9, desvio: [3, 1] },
  { nombre: 'Citra a secas', estilo: 'American IPA', hace: 61, litros: 20, malta: [['Pale Ale', 5.6], ['Caramelo 30', .2]], lupulo: [['Magnum', 22, 60], ['Citra', 25, 10], ['Citra', 50, 0]], levadura: 'US-05', macerado: 66, temp: 19, dias: 11, vols: 2.4, desvio: [-1, -1] },
  { nombre: 'Trigo de terraza', estilo: 'Weissbier', hace: 5, litros: 20, malta: [['Trigo malteado', 2.4], ['Pilsen', 2.2]], lupulo: [['Hallertau', 22, 60]], levadura: 'Munich Classic', macerado: 66, temp: 20, dias: 9, hervir: 75, vols: 3.1, desvio: [0, 0] }
]
/** Una cervecería inventada, con un año de elaboraciones, para probar la aplicación */
export function ejemplo(hoy: string): Datos {
  const d = basico(), dia = (hace: number) => new Date(Date.parse(hoy + 'T12:00:00Z') - hace * 864e5).toISOString().slice(0, 10), eq = { ...equipoDe(d), evaporation: 3 }, tune = { ...NO_TUNING, eff: .95 }, uso = new Map<number, number>()
  for (const m of CERVEZAS) {
    const c = catalogo(d), de = <T extends { name: string }>(xs: T[], n: string) => xs.find(x => x.name === n) ?? xs.find(x => x.name.includes(n))!, st = d.tipos_cerveza.find(t => t.nombre === m.estilo)!, id = d.recetas.length + 1
    const r: Recipe = { name: m.nombre, styleId: 't' + st.id, batchL: m.litros, grains: m.malta.map(([n, kg]) => ({ item: de(c.fermentables, n), kg })), hops: m.lupulo.map(([n, g, min]): HopLine => ({ item: de(c.hops, n), g, use: 'hervido', min, form: 'pellet' })), yeast: { item: de(c.yeasts, m.levadura), amount: 1, viability: 95 }, mill: { gap: 1.2 }, mash: { ratio: 3, sparge: 'lotes', grainTemp: 18, steps: [{ temp: m.macerado, min: 60 }] }, water: WATERS[1], salts: { gypsum: 0, cacl: 0, lactic: 0 }, boil: { min: m.hervir ?? 60, wpTemp: 80, wpMin: 0 }, ferm: { ambient: 20, steps: [{ temp: m.temp, days: m.dias }], condTemp: 15, condDays: 2 }, pack: { method: 'botella', vols: m.vols, sugar: 'sacarosa', tempC: 6, weeks: 4 }, equipment: eq, ibuMethod: 'brau' }
    const s = simulate(r, tune), e = aCuaderno(r, s, d, { fecha: dia(m.hace), hervido: 12 * 60 + 20 }), di = Math.round(s.og * 1000) + m.desvio[0], df = Math.round(s.fg * 1000) + m.desvio[1], fuera = m.hace > m.dias + 4, L = m.litros - 1.2, nulo = Object.fromEntries(['densidad_final_real', 'foto', 'acompanante1', 'acompanante2', 'acompanante3', 'acompanante4', 'densidad_final', 'temperatura2', 'botella33', 'botella50', 'botella75'].map(k => [k, null]))
    d.recetas.push({ ...nulo, ...e.receta, id, litros_antes: r2(s.boil.pre, 1), densidad_antes: Math.round(s.boil.preGravity * 1000) + m.desvio[0], densidad_caliente: di, temperatura: 20, ...(fuera ? { densidad_final: df, temperatura2: 20, botella33: Math.floor(L * .6 / .33), botella50: Math.floor(L * .4 / .5), botella75: 0 } : {}), observaciones: m.notas ?? null } as Receta)
    const push = (t: 'ingredientes' | 'maceracion' | 'filtrado', xs: object[], vacio: object) => xs.forEach(x => (d[t] as object[]).push({ ...vacio, ...x, id: d[t].length + 1, receta: id }))
    push('ingredientes', e.ingredientes, { paso: null, ingrediente: null, cantidad: null, hora: null, tiempo: null, tiempo2: null, coste: 0, ebc: null, ibus_unitario: null }); push('maceracion', e.maceracion, { paso: null, volumen: null, hervidor: null, macerador: null, inicio: null, final: null, tiempo: null, relacion: null }); push('filtrado', e.filtrado, { paso: null, litros: null, densidad: null, temperatura: null })
    for (const i of e.ingredientes) if (i.ingrediente) uso.set(i.ingrediente, (uso.get(i.ingrediente) ?? 0) + (i.cantidad ?? 0))
    if (fuera) d.quimicos_receta.push({ id: d.quimicos_receta.length + 1, receta: id, quimico: 1, cantidad: 48, coste: 1.44 })
    for (const [k, nota, aroma, amargor, cuerpo, quien, cambiaria] of m.catas ?? []) d.catas.push({ id: d.catas.length + 1, receta: id, fecha: dia(m.hace - k), quien, nota, aroma, amargor, cuerpo, gas: 0, cambiaria: cambiaria || null })
    for (const k of m.hace < 90 ? [1, 3, 7, 11, 14].filter(k => k <= m.hace) : []) { const p = s.ferm.points.find(q => q.day >= k * .92 + .1)!; d.lecturas.push({ id: d.lecturas.length + 1, receta: id, fecha: dia(m.hace - k), hora: '19:00', densidad: Math.round(1000 + (di - 1000) - (di - df) * (s.og - p.sg) / (s.og - s.fg)), temperatura: m.temp, nota: null }) }
  }
  // Compras: lo gastado más un sobrante, para que el almacén no salga vacío
  for (const [id, q] of uso) { const e = d.elementos.find(x => x.id === id)!, base = d.compras.find(c => c.elemento === id)?.precio ?? 0, cantidad = e.tipo === 0 ? Math.ceil(q / 1000 / (q > 5000 ? 5 : 1)) * (q > 5000 ? 5 : 1) + (e.color! < 20 && id !== AZUCAR ? 5 : 0) : e.tipo === 1 ? r2(Math.ceil((q + 40) / 100) / 10) : q + 1; d.compras.push({ id: d.compras.length + 1, elemento: id, cantidad, precio: r2(base * cantidad), fecha: dia(410) }) }
  return d
}
