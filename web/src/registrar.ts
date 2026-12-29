import { aCuaderno, type Completa, type Datos, type Real, type Recipe, type Result } from '../../engine/src/index'
import { api, get, intentar, set } from './store'
export { hoy, type Completa } from '../../engine/src/index'
export async function guardarCompleta(e: Completa, id: number | null, ok: string) {
  return intentar(async () => {
    const out = await api<{ receta: Datos['recetas'][number]; ingredientes: Datos['ingredientes']; maceracion: Datos['maceracion']; filtrado: Datos['filtrado']; quimicos_receta: Datos['quimicos_receta'] }>(id === null ? 'elaboraciones' : 'elaboraciones/' + id, id === null ? 'POST' : 'PUT', e)
    const d = get().datos, rid = out.receta.id, mix = <T extends { receta: number }>(xs: T[], ys: T[]) => [...xs.filter(x => x.receta !== rid), ...ys]
    set({ datos: { ...d, recetas: [...d.recetas.filter(r => r.id !== rid), out.receta], ingredientes: mix(d.ingredientes, out.ingredientes), maceracion: mix(d.maceracion, out.maceracion), filtrado: mix(d.filtrado, out.filtrado), quimicos_receta: mix(d.quimicos_receta, out.quimicos_receta) }, brew: rid })
    return out
  }, ok)
}
export async function registrar(r: Recipe, s: Result, real?: Real) { const o = await guardarCompleta(aCuaderno(r, s, get().datos, real), null, 'Apuntada en Mis cervezas'); if (o) set({ view: 'cervezas' }); return o }
