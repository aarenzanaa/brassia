import { CAPACIDAD } from '../../../engine/src/tirada'

export const GH = 1.95, FONDO = 0.2, BORDE = GH + 0.1, CANO = 2.75, GRAV = 127
export const gr = (y: number) => {
  const t = Math.max(0, y / GH)
  return 0.37 + 0.17 * t ** 0.9 + 0.045 * Math.exp(-(((t - 0.78) / 0.16) ** 2))
}

// Secciones circulares perpendiculares al eje del vaso. El factor pi se
// cancela al normalizar el volumen a la capacidad nominal.
const N = 96, dh = (BORDE - FONDO) / N
const radios = Array.from({ length: N }, (_, i) => gr(FONDO + (i + 0.5) * dh))
const acumulado = [0]
radios.forEach(r => acumulado.push(acumulado.at(-1)! + r * r))

export function altura(ml: number) {
  const v = Math.max(0, Math.min(1, ml / CAPACIDAD)) * acumulado[N]
  let i = 0
  while (i < N - 1 && acumulado[i + 1] < v) i++
  return FONDO + dh * (i + (v - acumulado[i]) / (radios[i] ** 2))
}

/** Espesor al apoyar el vaso. Los 15 cm útiles se ensanchan hacia la boca. */
export function espumaCm({ beer, foam }: { beer: number; foam: number }) {
  return (altura(beer + foam) - altura(beer)) * 15 / (BORDE - FONDO)
}

/** Tiempo desde que sale el chorro hasta que toca el vaso o la espuma. */
export function vueloChorro(velocidad: number, golpe: number) {
  const distancia = Math.max(0, CANO - golpe)
  return (Math.sqrt(velocidad ** 2 + 2 * GRAV * distancia) - velocidad) / GRAV
}

export function angulo(incl: number, lleno: number) {
  // Reserva margen hasta el labio bajo aunque se reanude casi al borde.
  return Math.min(incl * incl * (3 - 2 * incl), Math.max(0, (0.94 - lleno) * 2.85)) * 0.72
}

/** Fracción sumergida de cada disco por debajo de un plano horizontal. */
export function volumen(y: number, sin: number, cos: number) {
  let suma = 0
  for (let i = 0; i < N; i++) {
    const r = radios[i], z = y - (FONDO + (i + 0.5) * dh) * cos
    if (z >= r * sin) suma += r * r
    else if (z > -r * sin) {
      const x = z / (r * sin)
      suma += r * r * (Math.acos(-x) + x * Math.sqrt(1 - x * x)) / Math.PI
    }
  }
  return CAPACIDAD * suma / acumulado[N]
}

export function nivelInclinado(ml: number, sin: number, cos: number) {
  if (sin < 0.035) return altura(ml) * cos
  let bajo = FONDO * cos - gr(FONDO) * sin, alto = BORDE * cos + gr(BORDE) * sin
  for (let i = 0; i < 15; i++) {
    const medio = (bajo + alto) / 2
    if (volumen(medio, sin, cos) < ml) bajo = medio
    else alto = medio
  }
  return (bajo + alto) / 2
}

// Primer contacto de la vertical del caño con la pared interior o la base.
export function impacto(dx: number, sin: number, cos: number) {
  let bajo = FONDO, alto = BORDE
  for (let i = 0; i < 14; i++) {
    const h = (bajo + alto) / 2
    if (dx - sin * h > gr(h) * cos) bajo = h
    else alto = h
  }
  return { h: alto, y: (alto - dx * sin) / cos }
}
