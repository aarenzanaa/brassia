import { describe, expect, it } from 'vitest'
import { ajusteDensidad, azucarEmbotellado, convert, equipoDe, existencias, ficha, gradoBrau, ibuBrau, platoBrau, simulate, toRecipe, utilizacion } from '../src'

const T = (m: string) => new Date('1899-12-30T' + m + ':00Z')
const mdb: Record<string, Record<string, unknown>[]> = {
  Elementos: [{ Id_Elemento: 4, Tipo: 0, Nombre: 'Pale', Color: 8, 'Extraccion potencial': 1038, 'Extraccion porcentaje': 82.2, 'Regularización': 1.5 }, { Id_Elemento: 15, Tipo: 1, Nombre: 'Hallertau Mittlefruh', 'Alpha ácido': 4.5, Pellet: false, 'Regularización': -5 }, { Id_Elemento: 24, Tipo: 2, Nombre: 'Danstar Nottingham', 'Regularización': 0 }],
  Compra: [{ Id_Compra: 1, Elemento: 4, CantidadCompra: 10, Precio: 20, Fecha: new Date('2015-01-01Z') }, { Id_Compra: 2, Elemento: 15, CantidadCompra: 0.1, Precio: 3, Fecha: new Date('2015-01-01Z') }, { Id_Compra: 3, Elemento: 24, CantidadCompra: 2, Precio: 6, Fecha: new Date('2015-01-01Z') }],
  Pasos: [{ 'Id Paso': 1, Nombre: 'Mezcla', Macerado: true }, { 'Id Paso': 14, Nombre: 'Inicio', Coccion: true }, { 'Id Paso': 15, Nombre: 'Adición 1', Coccion: true }, { 'Id Paso': 21, Nombre: 'Final', Coccion: true }, { 'Id Paso': 22, Nombre: 'Fermentado 1', Fermentado: true }],
  Recetas: [{ Id: 1, Nombre: 'Prueba', Fecha: new Date('2015-01-24Z'), Litros_Antes_Hervir: 23, Litros_Despues_Hervir: 20, Densidad_Caliente: 1051, Temperatura: 25, Densidad_Final: 1010, Temperatura2: 20, Botella33: 47, Agua: 3, 'Precio Agua': 0.5, Luz: 10, 'Precio Kw': 0.15 }],
  Ingredientes: [{ Id: 1, Receta: 1, Paso: null, Ingrediente: 4, Cantidad: 5000, Coste: 10 }, { Id: 2, Receta: 1, Paso: 14, Ingrediente: 0, Hora: T('13:50') }, { Id: 3, Receta: 1, Paso: 15, Ingrediente: 15, Cantidad: 25, Tiempo: 70, Hora: T('14:00'), Coste: 0.8 }, { Id: 4, Receta: 1, Paso: 21, Ingrediente: 0, Hora: T('15:10') }, { Id: 5, Receta: 1, Paso: 22, Ingrediente: 24, Cantidad: 1, Tiempo2: 10, Coste: 3 }, { Id: 6, Receta: 99, Ingrediente: 4, Cantidad: 900 }],
  'Corrección densidad': [{ GRADOS: 25, CORRECC: 0.001 }, { GRADOS: 20, CORRECC: 0 }], 'CO2 propio': [{ ID: 1, Temperatura: 20, CO2: 0.85 }], 'Ajuste densidad': [{ ID: 1, Densidad: 1000, Azucar: 2.617, Agua: null }, { ID: 2, Densidad: 1001, Azucar: 2.621, Agua: 1 }]
}
const { datos: d, report } = convert(t => mdb[t] ?? []), r = d.recetas[0], f = ficha(d, r)
describe('fórmulas de la base de Access', () => {
  it('amargor: 25 g al 4,5 % durante 70 min en 23 L son 11,739 IBU', () => { expect(ibuBrau(25, 4.5, 70, false, 23)).toBeCloseTo(11.73913, 4); expect(f.ibu).toBeCloseTo(11.73913, 4) })
  it('utilización por tramos', () => { expect([0, 8, 9, 20, 60, 90].map(m => utilizacion(m, false))).toEqual([0, 5, 12, 15, 24, 27]); expect(utilizacion(60, true)).toBe(30) })
  it('alcohol con densidades corregidas por temperatura', () => { expect(f.di).toBeCloseTo(1052, 6); expect(f.grado).toBeCloseTo(gradoBrau(1052, 1010), 6); expect(platoBrau(1048)).toBeCloseTo(11.863, 2) })
  it('coste: ingredientes más agua y luz', () => { expect(f.total).toBeCloseTo(13.8 + 1.5 + 1.5, 6); expect(f.porLitro).toBeCloseTo(16.8 / (47 * 0.33), 6) })
  it('azúcar de embotellado y ajuste de densidad', () => { expect(azucarEmbotellado(d, 2.4, 20)).toBeCloseTo(6.2, 6); expect(azucarEmbotellado(d, 2.4, 20, true)).toBeCloseTo(7.13, 6); expect(ajusteDensidad(d, 1000, 1002).total).toBeCloseTo(5.238, 6) })
})
describe('importación', () => {
  it('conserva fechas y horas y descarta filas huérfanas', () => { expect(r.fecha).toBe('2015-01-24'); expect(d.ingredientes[1].hora).toBe('13:50'); expect(d.ingredientes[1].ingrediente).toBeNull(); expect(report.find(x => x.tabla === 'ingredientes')).toMatchObject({ leidas: 6, importadas: 5, huerfanas: 1 }) })
  it('existencias = compras + ajuste − gasto, en su unidad', () => { const x = existencias(d); expect(x.get(4)!.quedan).toBeCloseTo(6.5); expect(x.get(15)!.quedan).toBeCloseTo(70); expect(x.get(24)!.quedan).toBe(1) })
  it('una elaboración se puede simular', () => { const s = simulate(toRecipe(d, r, equipoDe(d))); expect(s.og).toBeGreaterThan(1.04); expect(s.og).toBeLessThan(1.07); expect(s.boil.pre).toBeCloseTo(23, 0); expect(s.ibuTabla).toBeGreaterThan(10) })
})
