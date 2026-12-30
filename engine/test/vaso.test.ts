import { describe, expect, it } from 'vitest'
import { altura, angulo, BORDE, CANO, espumaCm, FONDO, gr, GRAV, impacto, nivelInclinado, volumen, vueloChorro } from '../../web/src/tres/vaso'
import { avanzar, CAPACIDAD, tirada, vasoVacio } from '../src/tirada'

describe('geometría del tiraje', () => {
  it('respeta la base, el borde y el ensanchamiento del vaso', () => {
    expect(altura(0)).toBeCloseTo(FONDO)
    expect(altura(501)).toBeCloseTo(BORDE)
    expect(altura(250)).toBeGreaterThan((FONDO + BORDE) / 2)
  })
  it('conserva el volumen al inclinar, también con poca cerveza', () => {
    for (const a of [0.12, 0.35, 0.72]) {
      const s = Math.sin(a), c = Math.cos(a)
      for (const ml of [2, 40, 100, 250, 275]) {
        const y = nivelInclinado(ml, s, c)
        expect(volumen(y, s, c)).toBeCloseTo(ml, 1)
        expect(y).toBeLessThan(BORDE * c - gr(BORDE) * s)
      }
    }
  })
  it('el chorro toca la pared baja al inclinar y el fondo en vertical', () => {
    expect(impacto(0, 0, 1).y).toBeCloseTo(FONDO, 3)
    const s = Math.sin(0.72), c = Math.cos(0.72), dx = s * 1.72
    const { h, y } = impacto(dx, s, c)
    expect(dx - s * h - gr(h) * c).toBeCloseTo(0, 3)
    expect(y).toBeCloseTo(h * c - s * gr(h), 3)
  })
  it('el tiempo de vuelo termina justo en el punto de impacto', () => {
    for (const velocidad of [7, 10, 12]) for (const y of [.302, 1.08, 2.15]) {
      const t = vueloChorro(velocidad, y)
      expect(CANO - velocidad * t - GRAV * t * t / 2).toBeCloseTo(y, 6)
    }
  })
  it('la misma espuma ocupa menos altura en la boca ancha', () => {
    expect(espumaCm({ beer: 0, foam: CAPACIDAD })).toBeCloseTo(15)
    expect(espumaCm({ beer: 450, foam: 50 })).toBeLessThan(espumaCm({ beer: 50, foam: 50 }))
  })
  it('endereza el vaso sin desbordar y cierra al ras incluso con pocos fotogramas', () => {
    const q = tirada({ abv: 5, ibu: 30, ebc: 12, fg: 1.012, vols: 4, haze: 2, foam: 9 }, 18, 'inclinado')
    for (const dt of [1 / 60, .1]) {
      let e = { ...vasoVacio(), abierto: true }
      while (e.abierto && e.t < 20) {
        e = avanzar(e, q, 'inclinado', dt)
        const ml = e.beer + e.foam, a = angulo(e.incl, ml / CAPACIDAD)
        const s = Math.sin(a), c = Math.cos(a)
        expect(nivelInclinado(ml, s, c)).toBeLessThanOrEqual(BORDE * c - gr(BORDE) * s + 1e-6)
      }
      expect(e.abierto).toBe(false)
      expect(e.beer + e.foam).toBeCloseTo(CAPACIDAD, 6)
    }
  })
})
