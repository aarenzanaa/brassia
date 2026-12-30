/** Exposición de la escena. El color de la cerveza se calcula para esta */
export const EXPOSICION = 0.86
type V = [number, number, number]
const mul = (m: number[], v: V): V => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]]
function inversa(m: number[]) { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C); return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(x => x * k) }
// Matrices y curva ACES tal como las aplica three.js
const ENTRA = [0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777], SALE = [1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602], I_ENTRA = inversa(ENTRA), I_SALE = inversa(SALE)
const curva = (v: number) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)
const descurva = (y: number) => { const a = 1 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, c = -0.000090537 - 0.238081 * y; return (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a) }
const aLineal = (x: number) => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4, aSrgb = (x: number) => x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055
export const lineal = (hex: string): V => [1, 3, 5].map(i => aLineal(parseInt(hex.slice(i, i + 2), 16) / 255)) as V
/** La luz que tiene que salir del líquido para que en pantalla se vea justo ese color: el tono de la escena, deshecho */
export function luzPara(hex: string): V { const v = mul(I_SALE, lineal(hex)).map(x => descurva(Math.min(0.98, Math.max(0, x)))) as V; return mul(I_ENTRA, v).map(x => Math.max(0, x) * 0.6 / EXPOSICION) as V }
/** El color que se ve en pantalla con esa luz */
export function enPantalla(luz: V): V { return mul(SALE, mul(ENTRA, luz.map(x => x * EXPOSICION / 0.6) as V).map(curva) as V).map(x => Math.round(aSrgb(Math.min(1, Math.max(0, x))) * 255)) as V }
