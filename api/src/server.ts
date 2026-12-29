import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import MDBReader from 'mdb-reader'
import { z } from 'zod'
import { basico, convert, ejemplo, forecast, hoy, simulate, TABLES, type Datos, type Recipe } from '../../engine/src/index'
import { cols, connect, conservar, copia, insertar, leer, migrate, reemplazar, type Conn, type Db } from './db'
import { datos as datosSchema, elaboracion, equipment, filas, HIJAS, jornada, recipe, tabla } from './schema'

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'warn' }, bodyLimit: 60 * 1024 * 1024 })
class HttpError extends Error { constructor(public statusCode: number, message: string) { super(message) } }
let db: Db
const uuid = (p: unknown) => z.object({ id: z.uuid() }).parse(p).id, num = (p: unknown) => z.object({ id: z.coerce.number().int() }).parse(p).id, tablaDe = (p: unknown) => z.object({ tabla }).parse(p).tabla

app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer' }, (_req, body, done) => done(null, body))
app.setErrorHandler((e: Error & { statusCode?: number; code?: string }, req, reply) => {
  if (e instanceof z.ZodError) return reply.code(400).send({ error: 'Hay datos no válidos: ' + e.issues.slice(0, 3).map(i => `${i.path.join('.')}: ${i.message}`).join('; '), details: e.issues.map(i => ({ path: i.path.join('.'), message: i.message })) })
  if (e.code === '23503') return reply.code(409).send({ error: 'No se puede: hay otros datos que dependen de este elemento, o apunta a algo que no existe.' })
  if (e.code === '23505') return reply.code(409).send({ error: 'Ya existe una fila con ese número.' })
  const code = e.statusCode ?? 500
  if (code >= 500) req.log.error(e)
  return reply.code(code).send({ error: code >= 500 ? 'Error interno del servidor.' : e.message })
})

app.get('/api/health', async () => { await db.q('SELECT 1'); return { ok: true, base: db.kind } })
const ajuste = async (c: Conn, k: string) => (await c.q('SELECT valor FROM ajustes WHERE clave=$1', [k]))[0]?.valor ?? null
app.get('/api/todo', async () => ({
  datos: await leer(db), simulaciones: await db.q('SELECT id, data FROM simulaciones ORDER BY actualizada DESC'), equipos: (await db.q('SELECT data FROM equipos ORDER BY id')).map(r => r.data),
  importacion: await ajuste(db, 'importacion'), base: db.kind, jornada: await ajuste(db, 'jornada'), ejemplo: await ajuste(db, 'ejemplo') === true
}))

/* El día de elaboración en marcha. Si dos pantallas lo cambian a la vez, gana lo último */
const fijar = (c: Conn, k: string, v: unknown) => c.q('INSERT INTO ajustes VALUES ($1,$2) ON CONFLICT (clave) DO UPDATE SET valor=$2', [k, JSON.stringify(v)])
app.get('/api/jornada', async () => ({ jornada: await ajuste(db, 'jornada') }))
app.put('/api/jornada', async req => { const j = jornada.parse(req.body); await db.q("INSERT INTO ajustes VALUES ('jornada',$1) ON CONFLICT (clave) DO UPDATE SET valor=$1 WHERE (ajustes.valor->>'mod')::numeric <= $2", [JSON.stringify(j), j.mod]); return { jornada: await ajuste(db, 'jornada') } })
app.delete('/api/jornada', async (_, reply) => { await db.q("DELETE FROM ajustes WHERE clave='jornada'"); return reply.code(204).send() })

/* Empezar de cero, o con una cervecería de ejemplo. Nunca pisa datos propios */
app.post('/api/inicio', async req => {
  const { conEjemplo } = z.object({ conEjemplo: z.boolean() }).parse(req.body)
  await db.tx(async c => {
    const hay = (await c.q('SELECT 1 FROM recetas LIMIT 1'))[0] || (await c.q('SELECT 1 FROM elementos LIMIT 1'))[0]
    if (hay && (await ajuste(c, 'ejemplo')) !== true) throw new HttpError(409, 'Ya tienes datos. Para empezar de cero, descarga antes una copia.')
    if (hay) await copia(c, 'Antes de quitar los datos de ejemplo')
    await reemplazar(c, conEjemplo ? ejemplo(hoy()) : basico()); await c.q("DELETE FROM ajustes WHERE clave IN ('importacion', 'jornada')"); await fijar(c, 'ejemplo', conEjemplo)
  })
  return { ok: true }
})

/* Cualquier tabla */
app.post('/api/tabla/:tabla', async (req, reply) => { const t = tablaDe(req.params), row = filas[t].parse(req.body); return reply.code(201).send(await insertar(db, t, row, row.id !== undefined)) })
app.put('/api/tabla/:tabla/:id', async req => {
  const t = tablaDe(req.params), id = num(req.params), row = filas[t].parse(req.body), ks = TABLES[t].cols.map(c => c.name).filter(k => k !== 'id')
  const r = await db.q(`UPDATE ${t} SET ${ks.map((k, i) => `${k}=$${i + 2}`).join(', ')} WHERE id=$1 RETURNING ${cols(t)}`, [id, ...ks.map(k => row[k] ?? null)])
  if (!r[0]) throw new HttpError(404, 'No existe esa fila.')
  return r[0]
})
app.delete('/api/tabla/:tabla/:id', async (req, reply) => {
  const t = tablaDe(req.params), id = num(req.params)
  await db.tx(async c => { if (t === 'recetas') await copia(c, 'Antes de borrar una elaboración'); if (!(await c.q(`DELETE FROM ${t} WHERE id=$1 RETURNING id`, [id]))[0]) throw new HttpError(404, 'No existe esa fila.') })
  return reply.code(204).send()
})

/* Una elaboración con todos sus pasos, de una vez */
async function guardar(c: Conn, id: number | null, body: unknown) {
  const e = elaboracion.parse(body) as { receta: Record<string, unknown> } & Record<(typeof HIJAS)[number], Record<string, unknown>[]>, ks = TABLES.recetas.cols.map(k => k.name).filter(k => k !== 'id')
  const rid = id ?? (await insertar(c, 'recetas', e.receta, false)).id as number
  if (id !== null && !(await c.q(`UPDATE recetas SET ${ks.map((k, i) => `${k}=$${i + 2}`).join(', ')} WHERE id=$1 RETURNING id`, [id, ...ks.map(k => e.receta[k] ?? null)]))[0]) throw new HttpError(404, 'No existe esa elaboración.')
  for (const t of HIJAS) { await c.q(`DELETE FROM ${t} WHERE receta=$1`, [rid]); for (const row of e[t]) await insertar(c, t, { ...row, receta: rid }, false) }
  const out: Record<string, unknown> = { receta: (await c.q(`SELECT ${cols('recetas')} FROM recetas WHERE id=$1`, [rid]))[0] }
  for (const t of HIJAS) out[t] = await c.q(`SELECT ${cols(t)} FROM ${t} WHERE receta=$1 ORDER BY id`, [rid])
  return out
}
app.post('/api/elaboraciones', async (req, reply) => reply.code(201).send(await db.tx(c => guardar(c, null, req.body))))
app.put('/api/elaboraciones/:id', async req => { const id = num(req.params); return db.tx(c => guardar(c, id, req.body)) })

/* Simulaciones y equipos */
app.post('/api/simulaciones', async (req, reply) => reply.code(201).send((await db.q('INSERT INTO simulaciones (data) VALUES ($1) RETURNING id, data', [JSON.stringify(recipe.parse(req.body))]))[0]))
app.put('/api/simulaciones/:id', async req => { const r = await db.q('UPDATE simulaciones SET data=$2, actualizada=now() WHERE id=$1 RETURNING id, data', [uuid(req.params), JSON.stringify(recipe.parse(req.body))]); if (!r[0]) throw new HttpError(404, 'No existe esa simulación.'); return r[0] })
app.delete('/api/simulaciones/:id', async (req, reply) => { if (!(await db.q('DELETE FROM simulaciones WHERE id=$1 RETURNING id', [uuid(req.params)]))[0]) throw new HttpError(404, 'No existe esa simulación.'); return reply.code(204).send() })
app.put('/api/equipos/:id', async req => { const e = equipment.parse(req.body); if (e.id !== (req.params as { id: string }).id) throw new HttpError(400, 'El identificador no coincide.'); await db.q('INSERT INTO equipos (id, data) VALUES ($1,$2) ON CONFLICT (id) DO UPDATE SET data=$2', [e.id, JSON.stringify(e)]); return e })
app.post('/api/simular', async req => simulate(recipe.parse(req.body) as Recipe))
app.post('/api/rango', async req => forecast(recipe.parse(req.body) as Recipe))

/* Importar, copias y exportar */
async function importar(buf: Buffer, nombre: string) {
  let reader: MDBReader
  try { reader = new MDBReader(buf) } catch { throw new HttpError(400, 'Ese archivo no es una base de datos de Access que se pueda leer.') }
  const names = reader.getTableNames(), faltan = (['Recetas', 'Elementos', 'Ingredientes'] as const).filter(t => !names.includes(t))
  if (faltan.length) throw new HttpError(400, `Faltan tablas en ese archivo: ${faltan.join(', ')}. Elige «Brau meister_bs.mdb», que es el que guarda los datos.`)
  const { datos, report } = convert(t => names.includes(t) ? reader.getTable(t).getData() as Record<string, unknown>[] : [])
  const info = { nombre, fecha: new Date().toISOString(), report }
  await db.tx(async c => { await copia(c, `Antes de importar ${nombre}`); await reemplazar(c, await conservar(c, datos)); await fijar(c, 'importacion', info); await fijar(c, 'ejemplo', false) })
  return info
}
app.post('/api/importar', async req => { if (!Buffer.isBuffer(req.body)) throw new HttpError(400, 'Envía el archivo .mdb.'); return importar(req.body, String((req.query as { nombre?: string }).nombre ?? 'archivo.mdb').slice(0, 120)) })
app.get('/api/copias', async () => db.q("SELECT id, creada, motivo, jsonb_array_length(data->'recetas') AS elaboraciones FROM copias ORDER BY id DESC"))
app.post('/api/copias/:id/restaurar', async req => { const id = num(req.params); await db.tx(async c => { const r = await c.q('SELECT data FROM copias WHERE id=$1', [id]); if (!r[0]) throw new HttpError(404, 'No existe esa copia.'); await copia(c, 'Antes de restaurar una copia'); const d = r[0].data as Datos; await reemplazar(c, d.catas ? d : await conservar(c, d)); await fijar(c, 'ejemplo', false) }); return { ok: true } })
app.get('/api/exportar', async (_, reply) => reply.header('content-disposition', 'attachment; filename="brau-meister-copia.json"').send(await leer(db)))
app.post('/api/restaurar', async req => { const d = datosSchema.parse(req.body) as unknown as Datos; await db.tx(async c => { await copia(c, 'Antes de restaurar un archivo'); await reemplazar(c, d.catas ? d : await conservar(c, d)); await fijar(c, 'ejemplo', false) }); return { ok: true } })

for (const s of ['SIGTERM', 'SIGINT'] as const) process.once(s, async () => { await app.close(); await db?.close(); process.exit(0) })
async function start() {
  try {
    db = await connect(); await migrate(db)
    const dir = process.env.SEED_DIR, vacia = !(await db.q('SELECT 1 FROM elementos LIMIT 1'))[0] && !(await ajuste(db, 'importacion'))
    if (vacia && dir && existsSync(dir)) { const f = readdirSync(dir).filter(x => /\.mdb$/i.test(x)).sort((a, b) => Number(/_bs/i.test(b)) - Number(/_bs/i.test(a)))[0]; if (f) { const i = await importar(readFileSync(join(dir, f)), f); console.log(`Importado ${f}: ${i.report.find(r => r.tabla === 'recetas')!.importadas} elaboraciones`) } }
    const web = process.env.WEB_DIR
    if (web) await app.register(fastifyStatic, { root: web })
    app.setNotFoundHandler((_, reply) => reply.code(404).send({ error: 'Esa ruta no existe.' }))
    const port = Number(process.env.PORT ?? 3000)
    await app.listen({ host: process.env.HOST ?? '127.0.0.1', port }); console.log(`Brau meister lista en http://localhost:${port} (${db.kind})`)
  } catch (e) { console.error(e); process.exit(1) }
}
void start()
