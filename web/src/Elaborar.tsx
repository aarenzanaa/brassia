import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ebcToHex, type Recipe, type Result, type Style } from '../../engine/src/index'
import { get, recuperarBorrador, reservarBorrador, set, useStore } from './store'
import { fmt, palabraAmargor, palabraColor } from './ui'

export function enfocar(destino: HTMLElement | null) {
  destino?.focus({ preventScroll: true })
  destino?.scrollIntoView({ block: 'start' })
}

const trazos = {
  siguiente: 'M4 12h16m-7-7 7 7-7 7',
  anterior: 'M20 12H4m7-7-7 7 7 7',
  listo: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M7.5 12l3 3 6-6',
  compra: 'M2 3h3l3.2 13h11L22 7H6M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0m10 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  buscar: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5',
  abrir: 'M9 5l7 7-7 7',
  bajar: 'M6 9l6 6 6-6',
  ampliar: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5'
}
export function Icono({ nombre }: { nombre: keyof typeof trazos }) {
  return <svg className={nombre === 'abrir' ? 'chev' : 'simbolo'} width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={trazos[nombre]} /></svg>
}

export function Dialogo({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog className="dialogo-receta" ref={ref} aria-label={titulo} onCancel={cerrar}>
    <div className="cab"><h2>{titulo}</h2><button type="button" className="x" onClick={cerrar} aria-label="Cerrar">×</button></div>
    {children}
  </dialog>
}

/** La elección de un perfil no sustituye la receta hasta que se acepta la propuesta. */
export function useCambioReceta() {
  const [pendiente, esperar] = useState<{ abrir: () => void } | null>(null)
  const cambiar = (abrir: () => void) => {
    if (get().recipe === get().saved) abrir()
    else esperar({ abrir })
  }
  const cancelar = () => esperar(null)
  const aviso = pendiente && <Dialogo titulo="¿Cambiar de receta?" cerrar={cancelar}>
    <p>«{get().recipe.name || 'Sin nombre'}» tiene cambios sin guardar. Podrás recuperar este borrador desde Elaborar hasta que lo sustituyas por otro.</p>
    <div className="row">
      <button type="button" className="ghost" onClick={cancelar}>Cancelar</button>
      <button type="button" className="blue" onClick={() => { reservarBorrador(); cancelar(); pendiente.abrir() }}>Cambiar de receta</button>
    </div>
  </Dialogo>
  return { cambiar, aviso }
}

export function Recuperar() {
  const anterior = useStore(s => s.anterior)
  return anterior ? <button type="button" className="enlace recuperar" onClick={recuperarBorrador}>Recuperar borrador anterior · {anterior.recipe.name || 'Sin nombre'}</button> : null
}

export function Modos({ aMedida = false }: { aMedida?: boolean }) {
  return <div className="modos" role="group" aria-label="Asistentes">
    <button type="button" aria-pressed={!aMedida} onClick={() => set({ view: 'hacer' })}>Crear paso a paso</button>
    <button type="button" aria-pressed={aMedida} onClick={() => set({ view: 'disenar' })}>Ayúdame a elegir</button>
  </div>
}

export const opcionesEstilo = (estilos: Style[]) => [...estilos].sort((a, b) => a.name.localeCompare(b.name, 'es'))
  .map(x => [x.id, x.name, x.ebc[1] > 0 ? ebcToHex((x.ebc[0] + x.ebc[1]) / 2) : undefined] as const)

export function Prevision({ r, s, estilo, etiqueta = 'Previsión', margen, muestra }: {
  r: Recipe; s: Result; estilo: string; etiqueta?: string; margen?: string; muestra?: { estilo: boolean; cambiar: () => void }
}) {
  return <section className="prevision" aria-label="Cómo saldrá">
    <small>{etiqueta} · {fmt(r.batchL, 0)} L</small>
    <h2>{estilo}</h2>
    <dl>
      <div><dt>Alcohol</dt><dd>{fmt(s.abv)} %{margen && <small>{margen}</small>}</dd></div>
      <div><dt>Amargor</dt><dd>{fmt(s.ibu, 0)} IBU<small>{palabraAmargor(s.ibu)}</small></dd></div>
      <div><dt>{muestra ? (muestra.estilo ? 'Color del estilo' : 'Color de tus maltas') : 'Color'}</dt><dd><i style={{ background: s.hex }} />{fmt(s.ebc, 0)} EBC<small>{palabraColor(s.ebc)}</small>
        {muestra && <button className="comparar-color" type="button" onClick={muestra.cambiar}>{muestra.estilo ? 'Ver mis maltas' : 'Ver el estilo'}</button>}
      </dd></div>
    </dl>
  </section>
}

export function EscenaAmpliable({ children }: { children: ReactNode }) {
  const [grande, ampliar] = useState(false)
  return <div className={'escena-receta' + (grande ? ' ampliada' : '')}>
    <div className="scene">{children}</div>
    <button type="button" className="ampliar" aria-expanded={grande} onClick={() => ampliar(!grande)}>
      <Icono nombre="ampliar" /> {grande ? 'Reducir' : 'Ampliar'}
    </button>
  </div>
}
