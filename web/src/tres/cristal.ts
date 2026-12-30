import { torno } from './formas'
import { BORDE, FONDO, gr } from './vaso'

/** Perfil continuo, labio redondeado y pie macizo con rebaje inferior. */
export function cristal() {
  const perfil = (inicio: number, fin: number, espesor: number): [number, number][] =>
    Array.from({ length: 52 }, (_, i) => {
      const y = inicio + (fin - inicio) * i / 51
      return [gr(y) + espesor, y]
    })
  const r = gr(BORDE + 0.024)
  return {
    fuera: torno([[0.33, 0.015], [0.352, 0.002], [0.372, 0.002], [0.385, 0.008],
      [0.393, 0.022], [0.399, 0.045], ...perfil(0.075, BORDE + 0.024, 0.024),
      [r + 0.022, BORDE + 0.031], [r + 0.017, BORDE + 0.036], [r + 0.010, BORDE + 0.036],
      [r + 0.003, BORDE + 0.032], [r, BORDE + 0.024], [r, BORDE + 0.009]], 128, false),
    dentro: torno([[0, FONDO - 0.012], [0.33, FONDO - 0.012], [0.371, FONDO - 0.007],
      ...perfil(FONDO, BORDE + 0.024, 0)], 112, false),
    fondo: torno([[0, 0.041], [0.24, 0.033], [0.312, 0.022], [0.349, 0.006],
      [0.371, 0.006], [0.389, 0.021], [0.397, 0.06], [0.401, 0.108],
      [0.407, 0.165], [0.393, 0.204], [0.37, 0.192], [0.33, 0.186], [0, 0.186]], 112, false)
  }
}
