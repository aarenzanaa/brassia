// Prueba la API en marcha: node scripts/prueba-api.mjs http://localhost:8095 [archivo.mdb]
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const base = (process.argv[2] ?? 'http://localhost:8095') + '/api/'
const call = async (p, method = 'GET', body) => { const raw = body instanceof Uint8Array, r = await fetch(base + p, { method, headers: body === undefined ? {} : { 'content-type': raw ? 'application/octet-stream' : 'application/json' }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) }); return [r.status, r.status === 204 ? null : await r.json()] }
let [s, t] = await call('health'); assert.equal(s, 200); console.log('Base:', t.base)
const [, before] = await call('todo'), n = before.datos.recetas.length
;[s, t] = await call('elaboraciones', 'POST', { receta: { nombre: 'Prueba automática', fecha: '2026-01-02', densidad_caliente: 1050 }, filtrado: [{ litros: 20.5, densidad: 1040 }] }); assert.equal(s, 201); const id = t.receta.id
assert.equal(t.receta.fecha, '2026-01-02'); assert.equal(t.filtrado[0].litros, 20.5)
;[s, t] = await call('elaboraciones/' + id, 'PUT', { receta: { ...t.receta, id: undefined, nombre: 'Cambiada' }, filtrado: [] }); assert.equal(t.receta.nombre, 'Cambiada'); assert.equal(t.filtrado.length, 0)
for (const [p, m, b, want] of [['elaboraciones', 'POST', { receta: { nombre: '' } }, 400], ['elaboraciones', 'POST', { receta: { nombre: 'x', fecha: '2026-02-31' } }, 400], ['tabla/usuarios', 'POST', {}, 400], ['tabla/compras', 'POST', { elemento: 99999, cantidad: 1 }, 409], ['tabla/recetas/9999999', 'DELETE', undefined, 404], ['importar', 'POST', new Uint8Array([1, 2, 3]), 400], ['simulaciones', 'POST', { name: 'x' }, 400], ['nada', 'GET', undefined, 404]]) { const [c] = await call(p, m, b); assert.equal(c, want, `${m} ${p} -> ${c}, esperaba ${want}`) }
;[s] = await call('tabla/recetas/' + id, 'DELETE'); assert.equal(s, 204)
if (process.argv[3]) {
  ;[s, t] = await call('importar?nombre=prueba.mdb', 'POST', new Uint8Array(readFileSync(process.argv[3]))); assert.equal(s, 200, JSON.stringify(t))
  const [, copias] = await call('copias'); assert.ok(copias.length); ;[s] = await call(`copias/${copias[0].id}/restaurar`, 'POST'); assert.equal(s, 200)
  const [, todo] = await call('exportar'); [s, t] = await call('restaurar', 'POST', todo); assert.equal(s, 200, JSON.stringify(t))
  ;[s, t] = await call('tabla/elementos', 'POST', { tipo: 0, nombre: 'Temporal' }); assert.equal(s, 201); ;[s] = await call('tabla/elementos/' + t.id, 'DELETE'); assert.equal(s, 204)
}
const [, after] = await call('todo'); assert.equal(after.datos.recetas.length, n); assert.deepEqual(after.datos, before.datos)
console.log(`Correcto: ${n} elaboraciones y todos los datos intactos`)
