import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { arrancar } from '../../pruebas/servidor.mjs'
let s
const call = async (p, method = 'GET', body) => { const r = await fetch(`${s.base}/api/${p}`, { method, headers: body === undefined ? {} : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); return [r.status, r.status === 204 ? null : await r.json()] }, todo = async () => (await call('todo'))[1]
before(async () => { s = await arrancar(8197) }); after(() => s.parar())

test('empieza vacía y se puede cargar el ejemplo', async () => {
  assert.equal((await todo()).datos.elementos.length, 0)
  assert.equal((await call('inicio', 'POST', { conEjemplo: true }))[0], 200)
  const t = await todo(); assert.equal(t.ejemplo, true); assert.ok(t.datos.recetas.length >= 7); assert.ok(t.datos.catas.length > 0)
})
test('una elaboración se crea, se cambia y se borra con sus catas y lecturas', async () => {
  const [c, e] = await call('elaboraciones', 'POST', { receta: { nombre: 'Prueba', fecha: '2026-01-02' }, filtrado: [{ litros: 20.5, densidad: 1040 }] }); assert.equal(c, 201); const id = e.receta.id
  assert.equal((await call('tabla/catas', 'POST', { receta: id, nota: 4, amargor: -1, quien: 'Ana' }))[0], 201)
  assert.equal((await call('tabla/lecturas', 'POST', { receta: id, fecha: '2026-01-04', hora: '19:30', densidad: 1020, temperatura: 19 }))[0], 201)
  assert.equal((await call('elaboraciones/' + id, 'PUT', { receta: { nombre: 'Cambiada' } }))[1].receta.nombre, 'Cambiada')
  let t = await todo(); assert.equal(t.datos.catas.filter(x => x.receta === id).length, 1, 'editar no borra las catas')
  assert.equal((await call('tabla/recetas/' + id, 'DELETE'))[0], 204); t = await todo(); assert.equal([...t.datos.catas, ...t.datos.lecturas].filter(x => x.receta === id).length, 0)
})
test('rechaza lo que no vale', async () => {
  for (const [p, m, b, q] of [['tabla/catas', 'POST', { nota: 4 }, 400], ['tabla/catas', 'POST', { receta: 99999, nota: 4 }, 409], ['tabla/usuarios', 'POST', {}, 400], ['elaboraciones', 'POST', { receta: { nombre: '' } }, 400], ['elaboraciones', 'POST', { receta: { nombre: 'x', fecha: '2026-02-31' } }, 400], ['jornada', 'PUT', { paso: 1 }, 400], ['tabla/recetas/999999', 'DELETE', undefined, 404], ['nada', 'GET', undefined, 404]]) assert.equal((await call(p, m, b))[0], q, `${m} ${p}`)
})
test('el día en marcha se guarda y gana el último cambio', async () => {
  const { datos } = await todo(), item = (id, name) => ({ id, name }), receta = { name: 'Hoy', styleId: 't1', batchL: 20, grains: [{ item: { ...item('e1', 'Pilsen'), group: 'base', yield: .8, moisture: .04, ebc: 4, dp: 100, ferm: 1, density: .56, price: 2 }, kg: 4 }], hops: [], yeast: { item: { ...item('e50', 'US-05'), kind: 'ale', attenuation: .8, tMin: 15, tMax: 24, floc: .5, tolerance: 11, esters: .2, phenols: 0, unit: 'sobre', cells: 172, price: 4 }, amount: 1, viability: 95 }, mill: { gap: 1.2 }, mash: { ratio: 3, sparge: 'lotes', grainTemp: 18, steps: [{ temp: 66, min: 60 }] }, water: { ...item('m', 'Madrid'), ca: 1, mg: 1, na: 1, cl: 1, so4: 1, hco3: 1 }, salts: { gypsum: 0, cacl: 0, lactic: 0 }, boil: { min: 60, wpTemp: 80, wpMin: 0 }, ferm: { ambient: 20, steps: [{ temp: 19, days: 10 }], condTemp: 4, condDays: 2 }, pack: { method: 'botella', vols: 2.4, sugar: 'sacarosa', tempC: 6, weeks: 4 }, equipment: { ...item('mi-equipo', 'Mi equipo'), hopperL: 7, rollerLength: 12, rollerDiameter: 4, rpm: 180, mashTunL: 36, mashTunDiameter: 36, deadSpace: 1, kettleL: 35, evaporation: 3, kettleLoss: 0, kettlePower: 3, fermenterL: 30, tempControl: true, altitude: 650, efficiency: .9, gap: 1.1, medidos: ['hopperL'] } }
  assert.ok(datos); const j = (mod, paso) => ({ receta, inicio: 1, mod, paso, hechos: [], medidas: { litros_antes: 24 }, avisados: [], crono: null, hervido: null, minHervido: null })
  assert.equal((await call('jornada', 'PUT', j(10, 3)))[0], 200); assert.equal((await call('jornada', 'PUT', j(5, 1)))[1].jornada.paso, 3, 'un cambio viejo no pisa al nuevo'); assert.equal((await todo()).jornada.receta.equipment.gap, 1.1)
  assert.equal((await call('jornada', 'DELETE'))[0], 204); assert.equal((await call('jornada'))[1].jornada, null)
})
test('una copia se restaura igual, y una antigua sin catas no las borra', async () => {
  const [, copia] = await call('exportar'); assert.equal((await call('restaurar', 'POST', copia))[0], 200); assert.deepEqual((await todo()).datos, copia)
  const { catas, lecturas, ...vieja } = copia; assert.equal((await call('restaurar', 'POST', vieja))[0], 200); const t = await todo(); assert.deepEqual(t.datos.catas, catas); assert.deepEqual(t.datos.lecturas, lecturas)
  assert.ok((await call('copias'))[1].length > 0)
})
test('con datos propios no se puede empezar de cero sin querer', async () => { assert.equal((await todo()).ejemplo, false); assert.equal((await call('inicio', 'POST', { conEjemplo: false }))[0], 409) })
