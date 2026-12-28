/** Utilización de lúpulo por tramos de tiempo (Consulta_Coccion) */
export function utilizacion(min: number, pellet: boolean) {
  if (min <= 0) return 0
  const i = [9, 19, 29, 44, 59, 74].findIndex(x => min < x), t = pellet ? [6, 15, 19, 24, 27, 30, 34] : [5, 12, 15, 19, 22, 24, 27]
  return t[i < 0 ? 6 : i]
}
export const ibuBrau = (g: number, alpha: number, min: number, pellet: boolean, litrosAntes: number) => litrosAntes > 0 ? g * alpha * utilizacion(min, pellet) / (litrosAntes * 10) : 0
