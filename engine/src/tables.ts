/** Tablas de la aplicación y su equivalencia exacta con la base de Access. */
export type ColType = 'int' | 'num' | 'text' | 'bool' | 'date' | 'time'
export interface Col { name: string; from: string; type: ColType; ref?: TableName }
export type TableName = 'elementos' | 'compras' | 'quimicos' | 'compras_quimico' | 'pasos' | 'tipos_cerveza' | 'recetas' | 'ingredientes' | 'maceracion' | 'filtrado' | 'quimicos_receta' | 'correccion_densidad' | 'ajuste_densidad' | 'co2_propio' | 'extraccion' | 'configuracion' | 'catas' | 'lecturas'
const c = (name: string, from: string, type: ColType, ref?: TableName): Col => ({ name, from, type, ref })
/** El orden importa: primero las tablas a las que apuntan las demás. */
export const TABLES: Record<TableName, { from: string; cols: Col[]; /** no viene de Access */ propia?: true }> = {
  elementos: { from: 'Elementos', cols: [c('id', 'Id_Elemento', 'int'), c('tipo', 'Tipo', 'int'), c('nombre', 'Nombre', 'text'), c('forma', 'Forma', 'text'), c('extraccion_potencial', 'Extraccion potencial', 'num'), c('color', 'Color', 'num'), c('marca', 'Marca', 'text'), c('extraccion_porcentaje', 'Extraccion porcentaje', 'num'), c('adicionable', 'Adicionable', 'bool'), c('alpha', 'Alpha ácido', 'num'), c('pellet', 'Pellet', 'bool'), c('caracteristicas', 'Características', 'text'), c('regulacion', 'Regulación', 'num'), c('regularizacion', 'Regularización', 'num')] },
  compras: { from: 'Compra', cols: [c('id', 'Id_Compra', 'int'), c('elemento', 'Elemento', 'int', 'elementos'), c('cantidad', 'CantidadCompra', 'num'), c('precio', 'Precio', 'num'), c('fecha', 'Fecha', 'date')] },
  quimicos: { from: 'Quimicos', cols: [c('id', 'Id_Quimico', 'int'), c('nombre', 'Nombre Quimico', 'text'), c('caracteristicas', 'Caracteristicas', 'text'), c('regularizacion', 'Regularización', 'num')] },
  compras_quimico: { from: 'Compra_Químico', cols: [c('id', 'Id_CompraQ', 'int'), c('quimico', 'Químico', 'int', 'quimicos'), c('cantidad', 'CantidadComprada', 'num'), c('precio', 'Precio', 'num'), c('fecha', 'Fecha', 'date')] },
  pasos: { from: 'Pasos', cols: [c('id', 'Id Paso', 'int'), c('nombre', 'Nombre', 'text'), c('macerado', 'Macerado', 'bool'), c('filtrado', 'Filtrado', 'bool'), c('coccion', 'Coccion', 'bool'), c('fermentado', 'Fermentado', 'bool')] },
  tipos_cerveza: { from: 'Tipos cerveza', cols: [c('id', 'I_Tipo', 'int'), c('nombre', 'Tipo Nombre', 'text'), ...([['di', 'DI'], ['df', 'DF'], ['ibu', 'IBU'], ['color', 'Color'], ['grado', 'Grado'], ['carbonatacion', 'Carbonatación']] as const).flatMap(([a, b]) => [c(a + '_min', b + '_min', 'num'), c(a + '_max', b + '_max', 'num')])] },
  recetas: { from: 'Recetas', cols: [c('id', 'Id', 'int'), c('nombre', 'Nombre', 'text'), c('tipo', 'Tipo', 'int', 'tipos_cerveza'), c('fecha', 'Fecha', 'date'), c('litros_antes', 'Litros_Antes_Hervir', 'num'), c('litros_despues', 'Litros_Despues_Hervir', 'num'), c('densidad_antes', 'Densidad_antes_hervir', 'num'), c('densidad_caliente', 'Densidad_Caliente', 'num'), c('temperatura', 'Temperatura', 'num'), c('densidad_final', 'Densidad_Final', 'num'), c('temperatura2', 'Temperatura2', 'num'), c('densidad_final_real', 'Densidad_Final_Real', 'num'), c('ibus', 'IBUS', 'num'), c('observaciones', 'Observaciones', 'text'), c('agua', 'Agua', 'num'), c('precio_agua', 'Precio Agua', 'num'), c('luz', 'Luz', 'num'), c('precio_kw', 'Precio Kw', 'num'), c('foto', 'Foto', 'text'), c('botella33', 'Botella33', 'int'), c('botella50', 'Botella50', 'int'), c('botella75', 'Botella75', 'int'), c('carbonatacion', 'Carbonatación', 'text'), c('acompanante1', 'Acompañante1', 'text'), c('acompanante2', 'Acompañante2', 'text'), c('acompanante3', 'Acompañante3', 'text'), c('acompanante4', 'Acompañante4', 'text')] },
  ingredientes: { from: 'Ingredientes', cols: [c('id', 'Id', 'int'), c('receta', 'Receta', 'int', 'recetas'), c('paso', 'Paso', 'int', 'pasos'), c('ingrediente', 'Ingrediente', 'int', 'elementos'), c('cantidad', 'Cantidad', 'num'), c('hora', 'Hora', 'time'), c('tiempo', 'Tiempo', 'int'), c('tiempo2', 'Tiempo2', 'int'), c('coste', 'Coste', 'num'), c('ebc', 'EBC', 'num'), c('ibus_unitario', 'IBus_unitario', 'num')] },
  maceracion: { from: 'Maceración', cols: [c('id', 'Id_MaceracionReceta', 'int'), c('receta', 'Receta', 'int', 'recetas'), c('paso', 'Paso', 'int', 'pasos'), c('volumen', 'Volumen', 'num'), c('hervidor', 'Hervidor', 'num'), c('macerador', 'Macerador', 'num'), c('inicio', 'Inicio', 'time'), c('final', 'Final', 'time'), c('tiempo', 'Tiempo', 'int'), c('relacion', 'Relación', 'num')] },
  filtrado: { from: 'Filtrado', cols: [c('id', 'Id_FiltradoReceta', 'int'), c('receta', 'Receta', 'int', 'recetas'), c('paso', 'Paso', 'int', 'pasos'), c('litros', 'Litros', 'num'), c('densidad', 'Densidad', 'num'), c('temperatura', 'Temperatura', 'num')] },
  quimicos_receta: { from: 'Quimico Receta', cols: [c('id', 'Id QuimicoReceta', 'int'), c('receta', 'Receta', 'int', 'recetas'), c('quimico', 'Quimico', 'int', 'quimicos'), c('cantidad', 'Cantidad', 'num'), c('coste', 'Coste', 'num')] },
  correccion_densidad: { from: 'Corrección densidad', cols: [c('id', 'GRADOS', 'int'), c('correccion', 'CORRECC', 'num')] },
  ajuste_densidad: { from: 'Ajuste densidad', cols: [c('id', 'ID', 'int'), c('densidad', 'Densidad', 'num'), c('azucar', 'Azucar', 'num'), c('agua', 'Agua', 'num')] },
  co2_propio: { from: 'CO2 propio', cols: [c('id', 'ID', 'int'), c('temperatura', 'Temperatura', 'num'), c('co2', 'CO2', 'num')] },
  extraccion: { from: 'Extracción', cols: [c('id', 'Id', 'int'), c('potencial', 'Extracción potencial', 'int'), c('porcentaje', 'Porcentaje', 'num')] },
  configuracion: { from: 'Configuración', cols: [c('id', 'Id_Conf', 'int'), c('precio_agua', 'Precio_Agua', 'num'), c('precio_kw', 'Precio_Kw', 'num'), c('ruta_fotos', 'Ruta_Fotos', 'text'), c('capacidad_hervir', 'Capacidad_Antes_Hervir', 'num')] },
  catas: { from: 'Catas', propia: true, cols: [c('id', 'Número', 'int'), c('receta', 'Elaboración', 'int', 'recetas'), c('fecha', 'Fecha', 'date'), c('quien', 'Quién', 'text'), c('nota', 'Nota, de 1 a 5', 'int'), c('aroma', 'Aroma', 'int'), c('amargor', 'Amargor', 'int'), c('cuerpo', 'Cuerpo', 'int'), c('gas', 'Gas', 'int'), c('cambiaria', 'Qué cambiaría', 'text')] },
  lecturas: { from: 'Lecturas de fermentación', propia: true, cols: [c('id', 'Número', 'int'), c('receta', 'Elaboración', 'int', 'recetas'), c('fecha', 'Fecha', 'date'), c('hora', 'Hora', 'time'), c('densidad', 'Densidad', 'num'), c('temperatura', 'Temperatura', 'num'), c('nota', 'Nota', 'text')] }
}
export const TABLE_NAMES = Object.keys(TABLES) as TableName[]

type N = number | null; type S = string | null
export interface Elemento { id: number; tipo: N; nombre: S; forma: S; extraccion_potencial: N; color: N; marca: S; extraccion_porcentaje: N; adicionable: boolean | null; alpha: N; pellet: boolean | null; caracteristicas: S; regulacion: N; regularizacion: N }
export interface Compra { id: number; elemento: N; cantidad: N; precio: N; fecha: S }
export interface Quimico { id: number; nombre: S; caracteristicas: S; regularizacion: N }
export interface CompraQuimico { id: number; quimico: N; cantidad: N; precio: N; fecha: S }
export interface Paso { id: number; nombre: S; macerado: boolean | null; filtrado: boolean | null; coccion: boolean | null; fermentado: boolean | null }
export type TipoCerveza = { id: number; nombre: S } & Record<`${'di' | 'df' | 'ibu' | 'color' | 'grado' | 'carbonatacion'}_${'min' | 'max'}`, N>
export interface Receta { id: number; nombre: S; tipo: N; fecha: S; litros_antes: N; litros_despues: N; densidad_antes: N; densidad_caliente: N; temperatura: N; densidad_final: N; temperatura2: N; densidad_final_real: N; ibus: N; observaciones: S; agua: N; precio_agua: N; luz: N; precio_kw: N; foto: S; botella33: N; botella50: N; botella75: N; carbonatacion: S; acompanante1: S; acompanante2: S; acompanante3: S; acompanante4: S }
export interface Ingrediente { id: number; receta: number; paso: N; ingrediente: N; cantidad: N; hora: S; tiempo: N; tiempo2: N; coste: N; ebc: N; ibus_unitario: N }
export interface Maceracion { id: number; receta: number; paso: N; volumen: N; hervidor: N; macerador: N; inicio: S; final: S; tiempo: N; relacion: N }
export interface Filtrado { id: number; receta: number; paso: N; litros: N; densidad: N; temperatura: N }
export interface QuimicoReceta { id: number; receta: number; quimico: N; cantidad: N; coste: N }
/** En aroma, amargor, cuerpo y gas: -1 falta, 0 en su punto, 1 sobra */
export interface Cata { id: number; receta: number; fecha: S; quien: S; nota: N; aroma: N; amargor: N; cuerpo: N; gas: N; cambiaria: S }
export interface Lectura { id: number; receta: number; fecha: S; hora: S; densidad: N; temperatura: N; nota: S }
export interface Datos {
  catas: Cata[]; lecturas: Lectura[]
  elementos: Elemento[]; compras: Compra[]; quimicos: Quimico[]; compras_quimico: CompraQuimico[]; pasos: Paso[]; tipos_cerveza: TipoCerveza[]
  recetas: Receta[]; ingredientes: Ingrediente[]; maceracion: Maceracion[]; filtrado: Filtrado[]; quimicos_receta: QuimicoReceta[]
  correccion_densidad: { id: number; correccion: N }[]; ajuste_densidad: { id: number; densidad: N; azucar: N; agua: N }[]; co2_propio: { id: number; temperatura: N; co2: N }[]
  extraccion: { id: number; potencial: N; porcentaje: N }[]; configuracion: { id: number; precio_agua: N; precio_kw: N; ruta_fotos: S; capacidad_hervir: N }[]
}

/** Convierte las filas leídas del .mdb. Las que apuntan a algo que ya no existe se cuentan y se dejan fuera. */
export function convert(read: (accessTable: string) => Record<string, unknown>[]) {
  const out = {} as Record<TableName, Record<string, unknown>[]>, report: { tabla: TableName; origen: string; leidas: number; importadas: number; huerfanas: number }[] = []
  const pad = (n: number) => String(n).padStart(2, '0')
  const value = (v: unknown, t: ColType): unknown => {
    if (v === null || v === undefined || v === '') return null
    if (t === 'bool') return Boolean(v)
    if (t === 'int' || t === 'num') { const n = Number(v); return Number.isFinite(n) ? (t === 'int' ? Math.round(n) : n) : null }
    if (t === 'text') return String(v).replace(/\ufeff/g, '').trim() || null
    const d = v instanceof Date ? v : new Date(String(v) + (/Z$/.test(String(v)) ? '' : 'Z'))
    if (Number.isNaN(d.getTime())) return null
    return t === 'date' ? d.toISOString().slice(0, 10) : `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
  }
  for (const t of TABLE_NAMES) {
    if (TABLES[t].propia) { out[t] = []; continue }
    const rows = read(TABLES[t].from), ids = new Set<unknown>(), kept: Record<string, unknown>[] = []
    let orphans = 0
    for (const r of rows) {
      const o: Record<string, unknown> = {}
      let ok = true
      for (const k of TABLES[t].cols) {
        let v = value(r[k.from], k.type)
        if (k.ref && v === 0) v = null
        if (k.ref && v !== null && !out[k.ref].some(x => x.id === v)) { if (k.name === 'receta' || k.name === 'elemento') ok = false; v = null }
        if (k.name === 'receta' && v === null) ok = false
        o[k.name] = v
      }
      if (!ok || o.id === null || ids.has(o.id)) { orphans++; continue }
      ids.add(o.id); kept.push(o)
    }
    out[t] = kept
    report.push({ tabla: t, origen: TABLES[t].from, leidas: rows.length, importadas: kept.length, huerfanas: orphans })
  }
  return { datos: out as unknown as Datos, report }
}
