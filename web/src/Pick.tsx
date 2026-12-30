import { useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

const buscar = (s: string) => (s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
type Opcion<T> = readonly [T, string, string?]

/** La consulta es temporal. Solo elegir un resultado cambia el valor de la receta. */
export function Pick<T extends string>({ label, value, options, onChange, bare }: {
  label: string; value: T; options: readonly Opcion<T>[]; onChange: (v: T) => void; bare?: boolean
}) {
  const id = useId(), lista = id + '-lista'
  const campo = useRef<HTMLInputElement>(null), menu = useRef<HTMLDivElement>(null)
  const [abierto, abrir] = useState(false), [texto, escribir] = useState(''), [indice, marcar] = useState(0)
  const actual = options.find(([v]) => v === value)
  const palabras = buscar(texto).split(/\s+/)
  const filas = abierto && texto ? options.filter(([, nombre]) => {
    const hay = buscar(nombre)
    return palabras.every(p => hay.includes(p))
  }) : options
  const activo = Math.min(indice, filas.length - 1)
  function mostrar() {
    if (abierto) return
    escribir('')
    marcar(Math.max(0, options.findIndex(([v]) => v === value)))
    abrir(true)
  }
  function elegir(v: T, teclado = false) {
    abrir(false)
    if (!teclado) campo.current?.blur()
    if (v !== value) onChange(v)
  }

  // El menú sale de los paneles con scroll y de las tablas. Sigue al campo al abrir el teclado.
  useLayoutEffect(() => {
    if (!abierto) return
    const input = campo.current!, panel = menu.current!, pantalla = window.visualViewport
    function colocar() {
      const r = input.getBoundingClientRect(), inicio = pantalla?.offsetTop ?? 0
      const fin = inicio + (pantalla?.height ?? innerHeight), ancho = pantalla?.width ?? innerWidth
      const margen = pantalla?.offsetLeft ?? 0, w = Math.min(Math.max(r.width, 250), ancho - 20)
      const arriba = r.top - inicio, abajo = fin - r.bottom
      if (r.bottom < inicio || r.top > fin || r.right < margen || r.left > margen + ancho) { input.blur(); return }
      const subir = abajo < 244 && arriba > abajo
      Object.assign(panel.style, {
        left: Math.max(margen + 10, Math.min(r.left, margen + ancho - w - 10)) + 'px',
        width: w + 'px', maxHeight: Math.max(50, Math.min(318, (subir ? arriba : abajo) - 16)) + 'px',
        top: (subir ? r.top - 6 : r.bottom + 6) + 'px', transform: subir ? 'translateY(-100%)' : ''
      })
    }
    colocar()
    const observar = new ResizeObserver(colocar)
    observar.observe(input)
    window.addEventListener('scroll', colocar, true)
    window.addEventListener('resize', colocar)
    pantalla?.addEventListener('resize', colocar)
    pantalla?.addEventListener('scroll', colocar)
    return () => {
      observar.disconnect()
      window.removeEventListener('scroll', colocar, true)
      window.removeEventListener('resize', colocar)
      pantalla?.removeEventListener('resize', colocar)
      pantalla?.removeEventListener('scroll', colocar)
    }
  }, [abierto])

  useLayoutEffect(() => {
    if (!abierto && document.activeElement === campo.current) campo.current?.select()
    if (abierto && activo >= 0) menu.current?.children[activo]?.scrollIntoView({ block: 'nearest' })
  }, [abierto, activo, texto])

  return <div className="pick">
    {!bare && <label htmlFor={id}>{label}</label>}
    <div className="selector">
      {abierto ? <svg className="lupa" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" /></svg> :
        actual?.[2] && <i style={{ background: actual[2] }} />}
      <input id={id} ref={campo} type="text" role="combobox" autoComplete="off" spellCheck={false} autoCapitalize="none"
        aria-label={bare ? label : undefined} aria-expanded={abierto} aria-controls={abierto ? lista : undefined}
        aria-autocomplete="list" aria-activedescendant={abierto && activo >= 0 ? lista + activo : undefined}
        value={abierto ? texto : actual?.[1] ?? ''} placeholder={abierto ? 'Buscar…' : 'Sin elegir'}
        onFocus={mostrar} onClick={mostrar} onBlur={() => abrir(false)}
        onChange={e => { abrir(true); escribir(e.target.value); marcar(0) }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape' && abierto) { e.preventDefault(); e.stopPropagation(); abrir(false) }
          else if (e.key === 'Enter') {
            e.preventDefault()
            if (!abierto) mostrar()
            else if (activo >= 0) elegir(filas[activo][0], true)
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            if (!abierto) mostrar()
            else marcar(Math.max(0, Math.min(filas.length - 1, activo + (e.key === 'ArrowDown' ? 1 : -1))))
          }
        }} />
      {abierto ? <button type="button" className="cerrar-pick" aria-label="Cerrar opciones" tabIndex={-1}
        onMouseDown={e => e.preventDefault()} onClick={() => campo.current?.blur()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
      </button> : <svg className="flecha" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>}
    </div>
    {abierto && createPortal(<div className="opciones-pick" ref={menu} role="listbox" id={lista} aria-label={label}
      onMouseDown={e => e.preventDefault()}>
      {filas.map(([v, nombre, color], i) => <div key={v} id={lista + i} role="option" aria-selected={value === v}
        className={i === activo ? 'activa' : ''} onClick={() => elegir(v)}>
        {color && <i style={{ background: color }} />}<span>{nombre}</span>
        {value === v && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 7" /></svg>}
      </div>)}
      {!filas.length && <div role="option" aria-disabled="true">Sin resultados. Prueba con otro nombre.</div>}
    </div>, document.body)}
  </div>
}
