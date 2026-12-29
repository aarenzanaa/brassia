import { describe, expect, it } from 'vitest'
import { ajustePara, antesDeHervir, aprender, aCuaderno, basico, catalogo, conCambios, despuesDeHervir, disenar, ejemplo, equipoDe, existencias, fermentando, ficha, planDia, simulate, STYLES, toRecipe, toStyle, type Cata, type Lectura } from '../src'
const d = ejemplo('2026-06-15'), eq = equipoDe(d), a = aprender(d, eq), r = d.recetas.find(x => x.nombre === 'Citra a secas')!, q = toRecipe(d, r, eq), s = simulate(q, ajustePara(a, q.yeast.item.id))
const stock = existencias(d), despensa = { ...catalogo(d), hay: (id: string) => stock.get(Number(id.slice(1)))?.quedan ?? 0 }

describe('datos de ejemplo', () => {
  it('no apuntan a nada que no exista', () => { const e = new Set(d.elementos.map(x => x.id)), p = new Set(d.pasos.map(x => x.id)), ids = new Set(d.recetas.map(x => x.id)); for (const i of d.ingredientes) { expect(ids.has(i.receta)).toBe(true); if (i.ingrediente !== null) expect(e.has(i.ingrediente)).toBe(true); if (i.paso !== null) expect(p.has(i.paso)).toBe(true) } for (const x of [...d.catas, ...d.lecturas]) expect(ids.has(x.receta)).toBe(true) })
  it('las cervezas terminadas tienen alcohol razonable y el almacén no queda en negativo', () => { for (const x of d.recetas.filter(x => x.densidad_final)) { const g = ficha(d, x).grado!; expect(g).toBeGreaterThan(3); expect(g).toBeLessThan(11) } for (const x of stock.values()) expect(x.quedan).toBeGreaterThanOrEqual(0) })
  it('empezar de cero trae ingredientes y estilos, sin elaboraciones', () => { const b = basico(); expect(b.recetas).toHaveLength(0); expect(catalogo(b).fermentables.length).toBeGreaterThan(15); expect(b.tipos_cerveza).toHaveLength(STYLES.length) })
})
describe('día de elaboración', () => {
  const plan = planDia(q, s)
  it('avisa de cada lúpulo una vez y en orden', () => { const h = plan.find(p => p.id === 'hervir')!, t = h.avisos!.filter(x => x.t.startsWith('Echa')); expect(t).toHaveLength(q.hops.length); expect(h.min).toBe(q.boil.min); const f = h.avisos!.map(x => x.falta); expect(f).toEqual([...f].sort((x, y) => y - x)) })
  it('acaba echando la levadura', () => expect(plan.at(-1)!.id).toBe('levadura'))
  it('si se mide lo previsto, dice que va bien y llega a la densidad prevista', () => { const c = antesDeHervir(q, s, s.boil.pre, s.boil.preGravity * 1000); expect(c.nivel).toBe('bien'); expect(c.og).toBeCloseTo(s.og, 4) })
  it('con poca densidad propone hervir más o azúcar, y con mucha, agua', () => { const corto = antesDeHervir(q, s, s.boil.pre, s.boil.preGravity * 1000 - 5), alto = antesDeHervir(q, s, s.boil.pre, s.boil.preGravity * 1000 + 8); expect(corto.nivel).toBe('aviso'); expect(corto.opciones.join()).toMatch(/azúcar/); expect(corto.masMin).toBeGreaterThan(0); expect(alto.opciones[0]).toMatch(/agua/) })
  it('hervir los minutos propuestos lleva a la densidad buscada', () => { const pre = s.boil.preGravity * 1000 - 4, c = antesDeHervir(q, s, s.boil.pre, pre), porHora = s.boil.evaporated / (q.boil.min / 60), L = c.litros - porHora * c.masMin! / 60; expect((c.og - 1) * c.litros / L + 1).toBeCloseTo(s.og, 2) })
  it('después de hervir, el agua propuesta diluye hasta lo previsto', () => { const og = s.og * 1000 + 8, c = despuesDeHervir(s, 20, og), L = Number(/añade ([\d,]+) L/.exec(c.opciones[0])![1].replace(',', '.')); expect((og - 1000) * 20 / (20 + L)).toBeCloseTo((s.og - 1) * 1000, 0) })
  it('al cuaderno llegan las horas y medidas reales', () => { const e = aCuaderno(q, s, d, { fecha: '2026-06-01', hervido: 600, minHervido: 75, receta: { densidad_caliente: 1058, temperatura: 21 } }), h = e.ingredientes.filter(x => x.hora).map(x => x.hora); expect(e.receta.fecha).toBe('2026-06-01'); expect(e.receta.densidad_caliente).toBe(1058); expect(h[0]).toBe('10:00'); expect(h.at(-1)).toBe('11:15') })
})
describe('fermentación', () => {
  const viva = { ...r, id: 99, fecha: '2026-06-01', densidad_caliente: Math.round(s.og * 1000), temperatura: 20, densidad_final: null }, L = (day: number, sg: number): Lectura => ({ id: day, receta: 99, fecha: `2026-06-${String(1 + day).padStart(2, '0')}`, hora: '18:00', densidad: sg, temperatura: 20, nota: null }), en = (day: number) => Math.round(s.ferm.points.find(p => p.day >= day)!.sg * 1000), fg = Math.round(s.fg * 1000)
  it('reconoce la que va como toca', () => expect(fermentando(d, viva, [L(1, en(1)), L(3, en(3))], s, '2026-06-04')!.estado).toBe('bien'))
  it('reconoce la lenta y retrasa el final', () => { const f = fermentando(d, viva, [L(2, en(1)), L(4, en(2))], s, '2026-06-05')!; expect(f.estado).toBe('lenta'); expect(f.diaFin!).toBeGreaterThan(fermentando(d, viva, [], s, '2026-06-05')!.diaFin!) })
  it('solo deja embotellar si está quieta y abajo', () => { expect(fermentando(d, viva, [L(8, fg), L(11, fg)], s, '2026-06-12')!.estado).toBe('lista'); expect(fermentando(d, viva, [L(8, fg + 12), L(11, fg + 12)], s, '2026-06-12')!.estado).toBe('parada'); expect(fermentando(d, viva, [L(10, fg), L(11, fg)], s, '2026-06-12')!.estado).not.toBe('lista') })
})
describe('cata', () => {
  const c = (x: Partial<Cata>): Cata => ({ id: 1, receta: 1, fecha: null, quien: null, nota: 3, aroma: 0, amargor: 0, cuerpo: 0, gas: 0, cambiaria: null, ...x })
  it('sin quejas no cambia nada', () => expect(conCambios(q, [c({})]).recipe).toEqual(q))
  it('menos amargor baja los IBU sin tocar la malta', () => { const n = conCambios(q, [c({ amargor: 1 })]); expect(simulate(n.recipe).ibu).toBeLessThan(simulate(q).ibu * .92); expect(n.recipe.grains).toEqual(q.grains) })
  it('más cuerpo sube el macerado y más aroma suma lúpulo tardío', () => { const n = conCambios(q, [c({ cuerpo: -1, aroma: -1 })]), tarde = (x: typeof q) => x.hops.filter(h => h.min <= 15).reduce((z, h) => z + h.g, 0); expect(n.recipe.mash.steps[0].temp).toBe(q.mash.steps[0].temp + 2); expect(tarde(n.recipe)).toBeGreaterThan(tarde(q)); expect(Math.abs(simulate(n.recipe).ibu - simulate(q).ibu)).toBeLessThan(4) })
  it('opiniones contrarias se compensan', () => expect(conCambios(q, [c({ amargor: 1 }), c({ amargor: -1 })]).cambios).toEqual([]))
})
describe('receta a medida', () => {
  const pide = (n: string, soloTengo = false) => { const style = d.tipos_cerveza.map(toStyle).find(x => x.name === n)!, m = (x: [number, number]) => (x[0] + x[1]) / 2; return { p: { style, abv: m(style.abv), ibu: m(style.ibu), ebc: Math.max(4, m(style.ebc)), litros: 20, soloTengo }, get out() { return disenar(this.p, despensa, q, y => ajustePara(a, y)) } } }
  it.each(['American IPA', 'Weissbier', 'Belgian Tripel', 'Irish Stout', 'German Pils'])('%s: clava alcohol y amargor', n => { const x = pide(n), o = x.out; expect(o.length).toBeGreaterThan(0); expect(o[0].result.abv).toBeCloseTo(x.p.abv, 0); expect(Math.abs(o[0].result.ibu - x.p.ibu)).toBeLessThan(3); expect(o[0].result.ebc).toBeGreaterThan(x.p.ebc * .6); expect(o[0].result.ebc).toBeLessThan(x.p.ebc * 1.6) })
  it('con lo que hay, no pide comprar nada', () => { for (const o of pide('American IPA', true).out) expect(o.faltan).toEqual([]) })
  it('no pone malta tostada en una cerveza clara', () => { for (const o of pide('American IPA').out) expect(o.recipe.grains.some(g => g.item.ebc > 300)).toBe(false) })
})
it('el margen cubre a 8 de cada 10 y nunca es menor que la mediana de los errores', () => { expect(a.error!.p80.di).toBeGreaterThanOrEqual(a.error!.di * .8); expect(a.error!.p80.grado).toBeGreaterThan(0) })
