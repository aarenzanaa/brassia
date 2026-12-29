import { z } from 'zod'
import { TABLES, TABLE_NAMES, type TableName } from '../../engine/src/index'
const n = (min: number, max: number) => z.number().min(min).max(max)
const id = z.string().regex(/^[a-z0-9-]{1,60}$/), name = z.string().trim().min(1).max(120), notes = z.string().max(2000).optional()
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s), 'fecha no válida')
/** Validación de cada tabla, generada de la misma definición que crea la base de datos */
export const filas = Object.fromEntries(TABLE_NAMES.map(t => [t, z.object(Object.fromEntries(TABLES[t].cols.map(c => {
  const base: any = c.type === 'int' ? z.number().int().min(-1e9).max(1e9) : c.type === 'num' ? n(-1e9, 1e9) : c.type === 'bool' ? z.boolean() : c.type === 'date' ? fecha : c.type === 'time' ? z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'hora no válida') : z.string().max(8000)
  return [c.name, c.name === 'id' ? z.number().int().min(-1e9).max(1e9).optional() : c.name === 'elemento' || (c.name === 'receta' && TABLES[t].propia) ? base : base.nullable().default(null)]
})))])) as unknown as Record<TableName, z.ZodType<Record<string, unknown>>>
export const tabla = z.enum(TABLE_NAMES as [TableName, ...TableName[]])
const hijos = (t: TableName) => z.array((filas[t] as any).omit({ id: true, receta: true })).max(100).default([])
export const HIJAS = ['ingredientes', 'maceracion', 'filtrado', 'quimicos_receta'] as const
export const elaboracion = z.object({ receta: (filas.recetas as any).extend({ nombre: name }), ingredientes: hijos('ingredientes'), maceracion: hijos('maceracion'), filtrado: hijos('filtrado'), quimicos_receta: hijos('quimicos_receta') })
export const datos = z.object(Object.fromEntries(TABLE_NAMES.map(t => [t, TABLES[t].propia ? z.array(filas[t]).max(200000).optional() : z.array(filas[t]).max(200000)])))

const fermentable = z.object({ id, name, group: z.enum(['base', 'caramelo', 'tostada', 'copos', 'azucar', 'extracto', 'cascarilla']), yield: n(0, 1), moisture: n(0, .3), ebc: n(0, 3000), dp: n(0, 300), ferm: n(0, 1.1), density: n(.05, 2), price: n(0, 1e5), notes })
const aroma = z.object({ citrico: n(0, 10), tropical: n(0, 10), floral: n(0, 10), herbal: n(0, 10), resina: n(0, 10) })
const hop = z.object({ id, name, alpha: n(0, 40), oil: n(0, 10), aroma, price: n(0, 1e5), notes })
const yeast = z.object({ id, name, kind: z.enum(['ale', 'lager']), attenuation: n(.3, 1), tMin: n(0, 45), tMax: n(0, 50), floc: n(0, 1), tolerance: n(2, 25), esters: n(0, 1), phenols: n(0, 1), unit: z.enum(['g', 'sobre']), cells: n(.1, 5000), price: n(0, 1e5), notes })
const water = z.object({ id, name, ca: n(0, 1000), mg: n(0, 500), na: n(0, 1000), cl: n(0, 1000), so4: n(0, 2000), hco3: n(0, 1500) })
export const equipment = z.object({ id, name, hopperL: n(.5, 1e5), rollerLength: n(1, 300), rollerDiameter: n(1, 100), rpm: n(10, 2000), mashTunL: n(1, 1e6), mashTunDiameter: n(5, 2000), deadSpace: n(0, 1e4), kettleL: n(1, 1e6), evaporation: n(0, 1e5), kettleLoss: n(0, 1e4), kettlePower: n(.1, 1e5), fermenterL: n(1, 1e6), tempControl: z.boolean(), altitude: n(-400, 5000), efficiency: n(.3, 1), gap: n(.3, 4).optional(), medidos: z.array(z.string().max(40)).max(40).optional() })
export const recipe = z.object({
  name, styleId: id, batchL: n(1, 1e5), ibuMethod: z.enum(['brau', 'tinseth']).optional(),
  grains: z.array(z.object({ item: fermentable, kg: n(0, 1e5) })).max(40),
  hops: z.array(z.object({ item: hop, g: n(0, 1e6), use: z.enum(['primer-mosto', 'hervido', 'whirlpool', 'dry-hop']), min: n(0, 300), form: z.enum(['pellet', 'flor']) })).max(40),
  yeast: z.object({ item: yeast, amount: n(0, 1e6), viability: n(0, 100) }), mill: z.object({ gap: n(.3, 4) }),
  mash: z.object({ ratio: n(1, 10), sparge: z.enum(['continuo', 'lotes', 'ninguno', 'bolsa']), grainTemp: n(-10, 50), steps: z.array(z.object({ temp: n(20, 85), min: n(0, 240) })).min(1).max(8) }),
  water, salts: z.object({ gypsum: n(0, 1e5), cacl: n(0, 1e5), lactic: n(0, 1e5) }), boil: z.object({ min: n(0, 300), wpTemp: n(20, 100), wpMin: n(0, 180) }),
  ferm: z.object({ ambient: n(-5, 50), steps: z.array(z.object({ temp: n(0, 45), days: n(0, 120) })).min(1).max(8), condTemp: n(-2, 30), condDays: n(0, 365) }),
  pack: z.object({ method: z.enum(['botella', 'barril']), vols: n(0, 6), sugar: z.enum(['sacarosa', 'dextrosa']), tempC: n(-1, 30), weeks: n(0, 260) }), equipment
})

/** Un día de elaboración en marcha, para seguirlo desde cualquier pantalla */
export const jornada = z.object({
  receta: recipe, inicio: n(0, 1e14), mod: n(0, 1e14), paso: z.number().int().min(0).max(60), hechos: z.array(z.string().max(40)).max(60), medidas: z.record(z.string().max(40), n(-50, 1e6)), avisados: z.array(z.string().max(80)).max(200),
  crono: z.object({ paso: z.string().max(40), fin: n(0, 1e14).nullable(), queda: n(0, 1e9), total: n(0, 1e9) }).nullable(), hervido: n(0, 1e14).nullable(), minHervido: n(0, 1000).nullable()
})
