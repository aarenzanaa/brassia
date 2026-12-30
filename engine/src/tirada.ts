import { ebcToHex } from './simulate'
/** Cómo se comporta una cerveza al servirla. Estimación con relaciones conocidas, no una medida de laboratorio. */
export interface Servida { abv: number; ibu: number; ebc: number; fg: number; vols: number; haze: number; foam: number }
export type Vaso = 'inclinado' | 'recto'
/** Volúmenes de CO₂ que aguanta disueltos la cerveza a presión ambiente (ley de Henry, ajuste habitual en cervecería) */
export const co2Ambiente = (t: number) => 3.0378 - 0.050062 * (t * 1.8 + 32) + 0.00026555 * (t * 1.8 + 32) ** 2
/** Presión de barril, en bar, para mantener esos volúmenes a esa temperatura */
export function presionBarril(vols: number, t: number) { const f = t * 1.8 + 32; return Math.max(0, (-16.6999 - 0.0101059 * f + 0.00116512 * f * f + 0.173354 * f * vols + 4.24267 * vols - 0.0684226 * vols * vols) * 0.0689476) }
const lim = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export function tirada(c: Servida, temp: number, modo: Vaso) {
  const exceso = Math.max(0, c.vols - co2Ambiente(temp)), plato = 259 - 259 / Math.max(0.98, c.fg)
  // viscosidad relativa al agua a 20 °C: baja con la temperatura, sube con el extracto y algo con el alcohol
  const visc = 1.002 * Math.exp(-0.025 * (temp - 20)) * (1 + 0.032 * Math.max(0, plato + 1)) * (1 + 0.028 * c.abv)
  const parte = lim((0.05 + exceso * 0.115) * (0.6 + c.foam * 0.075) * (modo === 'recto' ? 1.7 : 0.8), 0.02, 0.75)
  const mitad = lim(38 + c.foam * 11 + Math.min(60, c.ibu) * 0.55 - Math.max(0, c.abv - 5) * 7 - Math.max(0, temp - 5) * 2.4 + (visc - 1.5) * 12, 18, 210)
  return {
    exceso, visc, plato, mitad, /** segundos hasta quedar en la mitad, con la bajada rápida del principio */ aguanta: Math.max(12, mitad - 24),
    /** parte del chorro que se convierte en espuma, en volumen */ parte,
    burbujas: lim(exceso / 2.2, 0, 1), subida: 1 / Math.sqrt(visc), caudal: 58 / (1 + (visc - 1.4) * 0.18),
    encaje: lim(c.ibu / 55 * 0.6 + c.foam / 10 * 0.5, 0, 1), aclara: lim(1.4 + exceso * 1.3 + c.haze * 0.15, 1, 6), condensa: lim((11 - temp) / 8, 0, 1), hex: ebcToHex(c.ebc), presion: presionBarril(c.vols, temp)
  }
}
export type Tirada = ReturnType<typeof tirada>
export interface EstadoVaso { t: number; beer: number; foam: number; turbio: number; abierto: boolean; incl: number; max: number; /** segundos desde que se cerró el grifo */ rep: number }
export const vasoVacio = (): EstadoVaso => ({ t: 0, beer: 0, foam: 0, turbio: 0, abierto: false, incl: 0, max: 0, rep: 0 })
export const CAPACIDAD = 500
/** Avanza el vaso dt segundos. La espuma lleva dentro un 22 % de cerveza que vuelve al vaso al caer. */
export function avanzar(e: EstadoVaso, q: Tirada, modo: Vaso, dt: number): EstadoVaso {
  const n = { ...e, t: e.t + dt }, LIQ = 0.22, lleno = (e.beer + e.foam) / CAPACIDAD, obj = modo === 'inclinado' && e.abierto ? (lleno < 0.55 ? 1 : lim((0.8 - lleno) / 0.25, 0, 1)) : 0
  n.incl += (obj - e.incl) * (1 - Math.exp(-dt * 3.2))
  const cae = 1 - Math.exp(-dt * Math.LN2 / q.mitad * (e.abierto ? 0.7 : 1 + 3.5 * Math.exp(-e.rep / 7)))
  if (e.abierto) {
    // Descontar el aire de la espuma que cae y cerrar justo al llegar al borde,
    // incluso cuando el navegador dibuja pocos fotogramas por segundo.
    const hueco = CAPACIDAD - e.beer - e.foam + e.foam * cae * (1 - LIQ)
    const cabe = Math.max(0, hueco) / (1 + q.parte * (1 - cae) * (1 - LIQ))
    const v = Math.min(q.caudal * dt, cabe), f = v * q.parte
    n.beer += v - f * LIQ
    n.foam += f
    n.turbio += (1 - e.turbio) * (1 - Math.exp(-dt * 2))
    if (v >= cabe) n.abierto = false
  } else n.turbio *= Math.exp(-dt / q.aclara)
  n.rep = e.abierto ? 0 : e.rep + dt
  // Las burbujas gordas revientan antes. El líquido drenado vuelve al vaso.
  const drenada = n.foam * cae
  n.foam -= drenada
  n.beer += drenada * LIQ
  n.max = Math.max(n.max, n.beer + n.foam)
  return n
}
/** El vaso ya servido, sin animación */
export function servida(q: Tirada, modo: Vaso, reposo = 2) { let e = { ...vasoVacio(), abierto: true }; for (let i = 0; i < 4000 && e.abierto; i++) e = avanzar(e, q, modo, 0.02); const pour = e.t; for (let i = 0; i < reposo * 20; i++) e = avanzar(e, q, modo, 0.05); return { e, segundos: pour } }
