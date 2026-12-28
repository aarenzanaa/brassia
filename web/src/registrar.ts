import { AZUCAR, existencias, type Datos, type Recipe, type Result } from '../../engine/src/index'
import { api, get, intentar, set } from './store'
export const hoy = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-') }
const r2 = (x: number) => Math.round(x * 100) / 100
export type Completa = { receta: Partial<Datos['recetas'][number]>; ingredientes: Partial<Datos['ingredientes'][number]>[]; maceracion: Partial<Datos['maceracion'][number]>[]; filtrado: Partial<Datos['filtrado'][number]>[]; quimicos_receta: Partial<Datos['quimicos_receta'][number]>[] }
const reloj = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`

/** Pasa una simulación al formato del cuaderno, con los mismos pasos que usa Brau meister */
export function aCuaderno(r: Recipe, s: Result, d: Datos): Completa {
  const x = existencias(d), conf = d.configuracion[0], num = (id: string) => id[0] === 'e' ? Number(id.slice(1)) : null, precio = (id: number | null, q: number) => r2((id === null ? 0 : x.get(id)?.precio ?? 0) * q)
  const paso = (name: RegExp, i = 0) => d.pasos.filter(p => name.test(p.nombre ?? ''))[i]?.id ?? null
  const ingredientes: Completa['ingredientes'] = r.grains.filter(g => g.kg > 0 && num(g.item.id) !== null).map(g => ({ ingrediente: num(g.item.id), paso: null, cantidad: Math.round(g.kg * 1000), coste: precio(num(g.item.id), g.kg) }))
  const boil = r.hops.filter(h => h.use !== 'dry-hop' && h.g > 0).sort((a, b) => b.min - a.min), start = 11 * 60
  ingredientes.push({ paso: paso(/^inicio$/i), hora: reloj(start) })
  boil.forEach((h, i) => { const min = h.use === 'whirlpool' ? 0 : h.use === 'primer-mosto' ? r.boil.min : Math.min(h.min, r.boil.min); ingredientes.push({ paso: paso(/^adici/i, Math.min(i, 5)), ingrediente: num(h.item.id), cantidad: h.g, tiempo: Math.round(min), hora: reloj(start + r.boil.min - min), coste: precio(num(h.item.id), h.g / 1000), ibus_unitario: r2(s.boil.hopIbu[r.hops.indexOf(h)]) }) })
  ingredientes.push({ paso: paso(/^final$/i), hora: reloj(start + r.boil.min) })
  ingredientes.push({ paso: paso(/^fermentado/i), ingrediente: num(r.yeast.item.id), cantidad: r.yeast.amount, tiempo2: Math.round(r.ferm.steps.reduce((a, b) => a + b.days, 0)), coste: precio(num(r.yeast.item.id), r.yeast.amount) })
  r.hops.filter(h => h.use === 'dry-hop' && h.g > 0).forEach((h, i) => ingredientes.push({ paso: paso(/^dry/i, Math.min(i, 1)), ingrediente: num(h.item.id), cantidad: h.g, tiempo2: 4, coste: precio(num(h.item.id), h.g / 1000) }))
  if (r.pack.method === 'botella' && s.pack.primingG > 0 && x.has(AZUCAR)) ingredientes.push({ ingrediente: AZUCAR, paso: null, cantidad: Math.round(s.pack.primingG), coste: precio(AZUCAR, s.pack.primingG / 1000) })
  const ramps = r.mash.steps.map((m, i) => ({ paso: i === 0 ? paso(/^mezcla$/i) : paso(/^rampa/i, Math.min(i - 1, 4)), volumen: i === 0 ? r2(s.water.mash) : 0, hervidor: i === 0 ? Math.round(s.water.strikeTemp) : null, macerador: m.temp, tiempo: Math.round(m.min), relacion: r2(s.water.ratio) }))
  return {
    receta: { nombre: r.name, tipo: r.styleId[0] === 't' ? Number(r.styleId.slice(1)) : null, fecha: hoy(), litros_antes: r2(s.boil.pre), litros_despues: r2(r.batchL), ibus: r2(s.ibuTabla), carbonatacion: String(r.pack.vols).replace('.', ','), agua: 3, precio_agua: conf?.precio_agua ?? null, luz: 8, precio_kw: conf?.precio_kw ?? null, observaciones: `Previsto por Brassia: densidad inicial ${Math.round(s.og * 1000)}, final ${Math.round(s.fg * 1000)}.` },
    ingredientes, maceracion: ramps, filtrado: s.water.sparge > 0.1 ? [{ paso: paso(/^lavado 1/i), litros: r2(s.water.sparge) }] : [], quimicos_receta: []
  }
}
export async function guardarCompleta(e: Completa, id: number | null, ok: string) {
  return intentar(async () => {
    const out = await api<{ receta: Datos['recetas'][number]; ingredientes: Datos['ingredientes']; maceracion: Datos['maceracion']; filtrado: Datos['filtrado']; quimicos_receta: Datos['quimicos_receta'] }>(id === null ? 'elaboraciones' : 'elaboraciones/' + id, id === null ? 'POST' : 'PUT', e)
    const d = get().datos, rid = out.receta.id, mix = <T extends { receta: number }>(xs: T[], ys: T[]) => [...xs.filter(x => x.receta !== rid), ...ys]
    set({ datos: { ...d, recetas: [...d.recetas.filter(r => r.id !== rid), out.receta], ingredientes: mix(d.ingredientes, out.ingredientes), maceracion: mix(d.maceracion, out.maceracion), filtrado: mix(d.filtrado, out.filtrado), quimicos_receta: mix(d.quimicos_receta, out.quimicos_receta) }, brew: rid })
    return out
  }, ok)
}
export async function registrar(r: Recipe, s: Result) { if (await guardarCompleta(aCuaderno(r, s, get().datos), null, 'Elaboración registrada en el cuaderno')) set({ view: 'cuaderno' }) }
