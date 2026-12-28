/** Móviles y tabletas: misma escena con menos carga para la gráfica */
const mm = (q: string) => typeof matchMedia !== 'undefined' && matchMedia(q).matches
export const ligero = mm('(pointer: coarse)') || Math.min(screen.width, screen.height) < 700 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 3
