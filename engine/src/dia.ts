import type { Result } from './simulate'
import type { HopLine, Recipe, Stage } from './types'
const f = (x: number, d = 0) => x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false })
/** Puntos de densidad por kilo de azúcar y litro */
const PUNTOS = 384

export type ClaveMedida = 'temp_macerado' | 'litros_antes' | 'densidad_antes' | 'temp_antes' | 'litros_despues' | 'densidad_caliente' | 'temperatura'
export interface Medida { k: ClaveMedida; label: string; d: number; unit: string; prev?: number }
export interface PasoDia { id: string; stage: Stage; t: string; texto: string; lista?: string[]; /** cuenta atrás, en minutos */ min?: number; /** avisos cuando falten estos minutos */ avisos?: { falta: number; t: string }[]; medidas?: Medida[]; /** duración aproximada */ dura: number }

/** Convierte la receta en los pasos del día de elaboración, en orden y con sus tiempos */
export function planDia(r: Recipe, s: Result): PasoDia[] {
  const grams = (h: HopLine) => `${f(h.g)} g de ${h.item.name}`, use = (u: HopLine['use']) => r.hops.filter(h => h.use === u && h.g > 0), out: PasoDia[] = [], add = (p: PasoDia) => out.push(p)
  const mashed = r.grains.filter(g => g.kg > 0 && g.item.group !== 'azucar' && g.item.group !== 'extracto'), sugars = r.grains.filter(g => g.kg > 0 && (g.item.group === 'azucar' || g.item.group === 'extracto'))
  if (mashed.length) {
    add({ id: 'moler', stage: 'molienda', t: 'Pesa y muele la malta', texto: `Son ${f(s.mill.kg, 2)} kg en ${s.mill.loads} ${s.mill.loads === 1 ? 'carga' : 'cargas'} de tolva.`, lista: mashed.map(g => `${f(g.kg, 2)} kg de ${g.item.name}`), dura: s.times.moler })
    add({ id: 'calentar', stage: 'macerado', t: 'Calienta el agua', texto: `${f(s.water.mash, 1)} L a ${f(s.water.strikeTemp)} °C. Al echar el grano bajará a ${f(r.mash.steps[0].temp)} °C.${s.water.sparge > 0.1 ? ` Ve preparando otros ${f(s.water.sparge, 1)} L a 76 °C para lavar.` : ''}`, dura: s.times.calentar })
    r.mash.steps.forEach((m, i) => add({ id: 'macerar' + i, stage: 'macerado', t: r.mash.steps.length > 1 ? `Reposo ${i + 1}: ${f(m.temp)} °C` : `Macera a ${f(m.temp)} °C`, texto: i ? `Sube a ${f(m.temp)} °C y pon el cronómetro cuando llegue.` : 'Mezcla el grano sin dejar grumos, mide la temperatura y pon el cronómetro.', min: m.min, avisos: m.min > 20 ? [{ falta: Math.round(m.min / 2), t: 'Remueve y mira la temperatura' }] : undefined, medidas: i ? undefined : [{ k: 'temp_macerado', label: 'Temperatura de la mezcla', d: 0, unit: '°C', prev: m.temp }], dura: m.min }))
    add({ id: 'filtrar', stage: 'macerado', t: s.water.sparge > 0.1 ? 'Filtra y lava el grano' : 'Saca el mosto', texto: `${s.water.sparge > 0.1 ? `Echa los ${f(s.water.sparge, 1)} L a 76 °C poco a poco. ` : ''}Tienes que juntar ${f(s.boil.pre, 1)} L con densidad ${f(s.boil.preGravity * 1000)}.`, medidas: [{ k: 'litros_antes', label: 'Litros en la olla', d: 1, unit: 'L', prev: s.boil.pre }, { k: 'densidad_antes', label: 'Densidad', d: 0, unit: '', prev: s.boil.preGravity * 1000 }, { k: 'temp_antes', label: 'medida a', d: 0, unit: '°C' }], dura: s.times.filtrar })
  }
  add({ id: 'llevar', stage: 'hervido', t: 'Lleva a hervir', texto: 'No la dejes sola: al romper a hervir sube la espuma. Pon el cronómetro en el paso siguiente cuando hierva de verdad.', lista: [...use('primer-mosto').map(h => `${grams(h)}, ya mismo`), ...sugars.map(g => `${f(g.kg, 2)} kg de ${g.item.name}, removiendo con el fuego apagado`)], dura: s.times.llevar })
  const boil = use('hervido').map(h => ({ falta: Math.min(Math.round(h.min), r.boil.min), t: `Echa ${grams(h)}` })).sort((a, b) => b.falta - a.falta)
  add({ id: 'hervir', stage: 'hervido', t: `Hierve ${f(r.boil.min)} minutos`, texto: boil.length ? 'Te aviso cuando toque cada lúpulo.' : 'Esta receta no lleva lúpulo en el hervido.', min: r.boil.min, avisos: [...boil, ...(r.boil.min >= 30 ? [{ falta: 15, t: 'Mete el serpentín para que se esterilice' }] : [])].sort((a, b) => b.falta - a.falta), dura: r.boil.min })
  if (r.boil.wpMin > 0 || use('whirlpool').length) add({ id: 'reposo', stage: 'hervido', t: 'Apaga y deja reposar', texto: `Remueve en círculos y espera a unos ${f(r.boil.wpTemp)} °C.`, lista: use('whirlpool').map(grams), min: r.boil.wpMin || undefined, dura: r.boil.wpMin })
  const T = r.equipment.tempControl ? r.ferm.steps[0].temp : r.ferm.ambient
  add({ id: 'enfriar', stage: 'fermentacion', t: `Enfría a ${f(T)} °C`, texto: 'Desde aquí, todo lo que toque la cerveza tiene que estar desinfectado. Cuando esté fría, mide.', medidas: [{ k: 'litros_despues', label: 'Litros al fermentador', d: 1, unit: 'L', prev: r.batchL }, { k: 'densidad_caliente', label: 'Densidad inicial', d: 0, unit: '', prev: s.og * 1000 }, { k: 'temperatura', label: 'medida a', d: 0, unit: '°C' }], dura: Math.max(10, s.times.enfriar - r.boil.wpMin) })
  add({ id: 'levadura', stage: 'fermentacion', t: 'Echa la levadura y cierra', texto: `${f(r.yeast.amount)} ${r.yeast.amount === 1 ? 'sobre' : 'sobres'} de ${r.yeast.item.name}. Remueve o agita bien para que coja aire, cierra y pon el burbujeador.`, dura: 10 })
  return out
}

export interface Consejo { nivel: 'bien' | 'aviso'; t: string; opciones: string[]; /** densidad inicial a la que se va */ og: number; litros: number; /** minutos de más que habría que hervir */ masMin?: number }
const redondo = (min: number) => Math.max(5, Math.round(min / 5) * 5)
/** Con lo medido antes de hervir, a qué densidad se llegará y cómo corregirlo a tiempo. La densidad va ya corregida por temperatura, en puntos (1050) */
export function antesDeHervir(r: Recipe, s: Result, litros: number, densidad: number): Consejo {
  const meta = (s.og - 1) * 1000, azucar = r.grains.filter(g => g.item.group === 'azucar' || g.item.group === 'extracto').reduce((a, g) => a + g.kg * g.item.yield * PUNTOS, 0), nominal = s.boil.pre * (s.boil.preGravity - 1) * 1000 + azucar
  // En proporción a lo previsto: si se mide justo lo previsto, sale justo lo previsto
  const puntos = meta * r.batchL * (litros * (densidad - 1000) + azucar) / (nominal || 1), vol = Math.max(1, litros - (s.boil.pre - r.batchL)), va = puntos / vol, dif = va - meta, og = 1 + va / 1000, porHora = s.boil.evaporated / (r.boil.min / 60 || 1)
  if (Math.abs(dif) <= 3) return { nivel: 'bien', t: `Vas bien: acabarás en ${f(1000 + va)} con ${f(vol, 1)} L.`, opciones: [], og, litros: vol }
  if (dif < 0) { const min = porHora > 0 ? (vol - puntos / meta) / porHora * 60 : 99, kg = -dif * vol / PUNTOS; return { nivel: 'aviso', t: `Vas corto: acabarás en ${f(1000 + va)} en vez de ${f(1000 + meta)}.`, opciones: [...(min <= 45 ? [`Hierve ${redondo(min)} minutos más antes de echar el primer lúpulo. Saldrán ${f(puntos / meta, 1)} L.`] : []), `${min <= 45 ? 'O añade' : 'Añade'} ${f(kg * 1000)} g de azúcar al hervir. Saldrán ${f(vol, 1)} L, con algo menos de cuerpo.`], og, litros: vol, masMin: min <= 45 ? redondo(min) : undefined } }
  return { nivel: 'aviso', t: `Vas pasado: acabarás en ${f(1000 + va)} en vez de ${f(1000 + meta)}.`, opciones: [`Añade ${f(puntos / meta - vol, 1)} L de agua a la olla. Saldrán ${f(puntos / meta, 1)} L.`, 'O déjala así: saldrá algo más fuerte.'], og, litros: vol }
}
/** Con lo medido ya en frío, qué se puede hacer todavía */
export function despuesDeHervir(s: Result, litros: number, densidad: number): Consejo {
  const meta = (s.og - 1) * 1000, va = densidad - 1000, dif = va - meta, og = densidad / 1000, abv = s.og > 1 ? s.abv * va / meta : 0
  if (Math.abs(dif) <= 3) return { nivel: 'bien', t: `Clavada. Con esa densidad tendrá un ${f(abv, 1)} % de alcohol.`, opciones: [], og, litros }
  if (dif < 0) return { nivel: 'aviso', t: `Ha quedado baja: tendrá un ${f(abv, 1)} % en vez de ${f(s.abv, 1)} %.`, opciones: [`Para llegar, disuelve ${f(-dif * litros / PUNTOS * 1000)} g de azúcar en un poco de agua hirviendo, enfría y añádelo.`, 'O déjala así: saldrá más ligera.'], og, litros }
  return { nivel: 'aviso', t: `Ha quedado alta: tendrá un ${f(abv, 1)} % en vez de ${f(s.abv, 1)} %.`, opciones: [`Para bajarla, añade ${f(litros * (va / meta - 1), 1)} L de agua hervida y fría.`, 'O déjala así: saldrá más fuerte.'], og, litros }
}
