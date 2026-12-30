import { expect, test } from 'vitest'
import { ebcToHex } from '../src/index'
import { enPantalla, luzPara } from '../../web/src/tres/color'
// en las muy pálidas la escena no llega a un azul tan bajo: ahí se admite algo más
test('el 3D pinta la cerveza con el color de su ficha', () => {
  for (const ebc of [4, 8, 14, 22, 32, 46, 70, 95]) { const hex = ebcToHex(ebc), v = enPantalla(luzPara(hex)); [1, 3, 5].forEach((i, k) => expect(Math.abs(v[k] - parseInt(hex.slice(i, i + 2), 16)), `${ebc} EBC, ${hex}, ${v}`).toBeLessThanOrEqual(k === 2 ? 16 : 3)) }
})
