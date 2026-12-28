import { describe, expect, it } from 'vitest'
import { calibrate, EQUIPMENT, fitTargets, forecast, mashKinetics, RECIPES, scaleRecipe, simulate, STYLES, styleMatch, SWEEPS, sweep, type SweepKey } from '../src'

const pale = RECIPES[0], s = simulate(pale)
const at = (key: SweepKey, v: number) => simulate(SWEEPS[key].set(pale, v))

describe('recetas de ejemplo', () => {
  it.each(RECIPES.map(r => [r.name, r] as const))('%s encaja en su estilo y no da peligros', (_, r) => {
    const x = simulate(r), m = styleMatch(x, STYLES.find(t => t.id === r.styleId)!)
    expect(x.notices.filter(n => n.level === 'peligro')).toEqual([])
    expect(m.score, JSON.stringify({ og: x.og, fg: x.fg, abv: x.abv, ibu: x.ibu, ebc: x.ebc })).toBeGreaterThan(0.8)
  })
})
describe('balances', () => {
  it('el agua cuadra: entra lo que se retiene más lo que se hierve', () => {
    const inn = s.water.mash + s.water.sparge
    expect(inn).toBeCloseTo(s.water.total, 6)
    expect(inn).toBeGreaterThan(s.boil.pre)
    expect(s.boil.pre * 1 - s.boil.evaporated).toBeCloseTo(s.boil.post / 0.96, 6)
  })
  it('el rendimiento de macerado queda en un rango real', () => { expect(s.mash.efficiency).toBeGreaterThan(0.7); expect(s.mash.efficiency).toBeLessThan(0.9) })
  it('Tinseth: 28 g al 10 % durante 60 min, unas 32 IBU a nivel del mar en 20 L', () => {
    const r = { ...pale, hops: [{ ...pale.hops[0], g: 28, form: 'flor' as const, item: { ...pale.hops[0].item, alpha: 10 } }], boil: { ...pale.boil, wpMin: 0 }, equipment: { ...pale.equipment, altitude: 0, kettleLoss: 0 } }
    const x = simulate(r); expect(x.ibu).toBeGreaterThan(28); expect(x.ibu).toBeLessThan(36)
  })
})
describe('tolva y molino', () => {
  it('cargas = grano entre lo que cabe', () => { expect(s.mill.loads).toBe(Math.ceil(s.mill.kg / s.mill.loadKg)); expect(at('tolva', 2).mill.loads).toBeGreaterThan(at('tolva', 30).mill.loads); expect(at('tolva', 30).mill.loads).toBe(1) })
  it('la tolva cambia el tiempo pero no la cerveza', () => { expect(at('tolva', 2).og).toBe(at('tolva', 60).og); expect(at('tolva', 2).mill.total).toBeGreaterThan(at('tolva', 60).mill.total) })
  it('abrir rodillos baja la densidad; cerrarlos sube el riesgo de atasco', () => { expect(at('rodillos', 1.8).og).toBeLessThan(at('rodillos', 1).og); expect(at('rodillos', 0.7).mash.stuck).toBeGreaterThan(at('rodillos', 1.2).mash.stuck) })
})
describe('tendencias', () => {
  it('macerar más caliente deja más cuerpo', () => {
    expect(at('macerado', 63).fg).toBeLessThan(at('macerado', 66).fg); expect(at('macerado', 66).fg).toBeLessThan(at('macerado', 70).fg)
    const f = (t: number) => mashKinetics([{ temp: t, min: 60 }], 100, 5.4).at(-1)!.fermentable / mashKinetics([{ temp: 66, min: 60 }], 100, 5.4).at(-1)!.fermentable
    expect(f(63)).toBeGreaterThan(1); expect(f(63)).toBeLessThan(1.08); expect(f(70)).toBeGreaterThan(0.82); expect(f(70)).toBeLessThan(0.95)
  })
  it('a más altitud, menos amargor', () => expect(at('altitud', 2500).ibu).toBeLessThan(at('altitud', 0).ibu))
  it('envasar antes de tiempo avisa de botellas peligrosas', () => expect(at('dias', 1).notices.some(n => n.level === 'peligro')).toBe(true) )
})
describe('predicción', () => {
  it('escalar conserva densidad y amargor en otro equipo', () => { for (const e of EQUIPMENT) { const x = simulate(scaleRecipe(pale, e.fermenterL * 0.75, e)); expect(x.og).toBeCloseTo(s.og, 3); expect(Math.abs(x.ibu - s.ibu)).toBeLessThan(0.6) } })
  it('ajusta a objetivos', () => { const x = simulate(fitTargets(pale, { abv: 6, ibu: 50 })); expect(x.abv).toBeCloseTo(6, 1); expect(x.ibu).toBeCloseTo(50, 0) })
  it('el rango contiene la predicción', () => { const f = forecast(pale); expect(f.og.lo).toBeLessThan(s.og); expect(f.og.hi).toBeGreaterThan(s.og) })
  it('calibra con lotes reales', () => { const c = calibrate(Array(9).fill({ recipe: pale, measured: { og: 1 + (s.og - 1) * 0.9, fg: s.fg } })); expect(c.eff).toBeCloseTo(0.91, 2); expect(simulate(pale, c).og).toBeLessThan(s.og) })
  it('todos los barridos dan números finitos', () => { for (const k of Object.keys(SWEEPS) as SweepKey[]) for (const p of sweep(pale, k)) for (const v of [p.s.og, p.s.fg, p.s.abv, p.s.ibu, p.s.cost, p.s.brewDay]) expect(Number.isFinite(v)).toBe(true) })
  it('una receta vacía no rompe nada', () => { const x = simulate({ ...pale, grains: [], hops: [], yeast: { ...pale.yeast, amount: 0 } }); expect(x.abv).toBe(0); expect(Number.isFinite(x.brewDay)).toBe(true); expect(Number.isFinite(x.kcal)).toBe(true) })
})
