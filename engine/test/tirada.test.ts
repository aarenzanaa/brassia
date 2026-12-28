import { describe, expect, it } from 'vitest'
import { CAPACIDAD, co2Ambiente, presionBarril, servida, tirada } from '../src'
const base = { abv: 5, ibu: 30, ebc: 12, fg: 1.012, vols: 2.4, haze: 2, foam: 5 }
describe('tirar del grifo', () => {
  it('la solubilidad del CO2 y la presión de barril salen como en las tablas', () => { expect(co2Ambiente(0)).toBeCloseTo(1.71, 1); expect(co2Ambiente(20)).toBeCloseTo(0.86, 1); expect(presionBarril(2.5, 4)).toBeGreaterThan(0.7); expect(presionBarril(2.5, 4)).toBeLessThan(0.95) })
  it('llena el vaso sin pasarse y no crea cerveza', () => { for (const m of ['inclinado', 'recto'] as const) { const { e } = servida(tirada(base, 6, m), m, 0); expect(e.beer + e.foam).toBeLessThan(CAPACIDAD * 1.01); expect(e.beer).toBeGreaterThan(250) } })
  it('más gas, más calor y vaso recto dan más espuma', () => { const f = (c = base, t = 6, m: 'inclinado' | 'recto' = 'inclinado') => servida(tirada(c, t, m), m, 0).e.foam; expect(f({ ...base, vols: 3.2 })).toBeGreaterThan(f()); expect(f(base, 14)).toBeGreaterThan(f()); expect(f(base, 6, 'recto')).toBeGreaterThan(f()) })
  it('la espuma dura menos con mucho alcohol y más con lúpulo', () => { expect(tirada({ ...base, abv: 9 }, 6, 'recto').mitad).toBeLessThan(tirada(base, 6, 'recto').mitad); expect(tirada({ ...base, ibu: 60 }, 6, 'recto').mitad).toBeGreaterThan(tirada(base, 6, 'recto').mitad) })
  it('más densidad final, más viscosa y burbujas más lentas', () => { const a = tirada(base, 6, 'recto'), b = tirada({ ...base, fg: 1.025 }, 6, 'recto'); expect(b.visc).toBeGreaterThan(a.visc); expect(b.subida).toBeLessThan(a.subida) })
})
