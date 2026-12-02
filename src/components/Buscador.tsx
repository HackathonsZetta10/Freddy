// Buscador de la cabecera (Ctrl+K / ⌘K) y salto a sección (`?s=<id>` y, si hace falta, `&t=<id de pestaña>`).
import { Fragment, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { SUGERENCIAS, buscar, coincide, destino, normalizar, rutaLegible, tokenizar } from '../data/busqueda'
import './buscador.css'

const MAX_ESPERA_MS = 1500
const DESTELLO_MS = 1800

const reduceMovimiento = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Altura de la cabecera fija, para que no tape el título de la sección. */
const altoCabecera = () => document.querySelector('.topbar')?.getBoundingClientRect().height ?? 64

function destellar(el: HTMLElement) {
  el.classList.remove('bs-destello')
  void el.offsetWidth // reinicia la animación si se repite el salto
  el.classList.add('bs-destello')
  window.setTimeout(() => el.classList.remove('bs-destello'), DESTELLO_MS)
}

/**
 * Sin UI. Al cambiar la location: si hay `?s=<id>`, abre la pestaña `&t=<id>` (si se indica), espera a que
 * exista el elemento (reintenta cada frame hasta ~1,5 s, para páginas que pintan en diferido), hace scroll
 * suave hasta él y lo resalta un momento. Sin `s`, sube arriba del todo.
 */
export function IrASeccion() {
  const { key, pathname, search } = useLocation()

  useEffect(() => {
    const params = new URLSearchParams(search)
    const s = params.get('s')
    const t = params.get('t')
    if (!s) {
      window.scrollTo(0, 0)
      return
    }
    let vivo = true
    let raf = 0
    let correccion = 0
    let pestanaHecha = !t
    const inicio = performance.now()

    const ir = (el: HTMLElement) => {
      el.style.scrollMarginTop = `${Math.round(altoCabecera() + 12)}px`
      el.scrollIntoView({ behavior: reduceMovimiento() ? 'auto' : 'smooth', block: 'start' })
    }

    const paso = () => {
      if (!vivo) return
      if (!pestanaHecha && t) {
        const tab = document.getElementById(t)
        if (tab) {
          if (tab.getAttribute('aria-selected') !== 'true') tab.click()
          pestanaHecha = true
          raf = requestAnimationFrame(paso) // la pestaña pinta su contenido en el siguiente render
          return
        }
      }
      const el = document.getElementById(s)
      if (el) {
        ir(el)
        destellar(el)
        // Si la página se recoloca mientras carga (gráficos, imágenes), se corrige una vez
        correccion = window.setTimeout(() => {
          if (!vivo) return
          const desvio = Math.abs(el.getBoundingClientRect().top - (altoCabecera() + 12))
          const alFinal = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
          if (desvio > 48 && !alFinal) ir(el)
        }, 1200)
        return
      }
      if (performance.now() - inicio < MAX_ESPERA_MS) raf = requestAnimationFrame(paso)
    }

    // Primer intento en el siguiente frame: deja pintar la página nueva
    raf = requestAnimationFrame(paso)
    return () => {
      vivo = false
      cancelAnimationFrame(raf)
      window.clearTimeout(correccion)
    }
  }, [key, pathname, search])

  return null
}

/* ------------------------------------------------------------------ resaltado */

function Resaltado({ texto, tokens }: { texto: string; tokens: string[] }) {
  if (!tokens.length) return <>{texto}</>
  const palabras = texto.split(' ')
  return (
    <>
      {palabras.map((w, i) => {
        const partes = normalizar(w).split(' ').filter(Boolean)
        const marca = partes.some((p) => tokens.some((t) => coincide(t, p) > 0))
        return (
          <Fragment key={i}>
            {i > 0 && ' '}
            {marca ? <mark>{w}</mark> : w}
          </Fragment>
        )
      })}
    </>
  )
}

/* ------------------------------------------------------------------ buscador */

type Item = { clave: string; titulo: string; migas: string; resumen?: string; url: string; faq?: boolean }

const esMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent)

export default function Buscador() {
  const [abierto, setAbierto] = useState(false)
  const [q, setQ] = useState('')
  const [activo, setActivo] = useState(0)
  const navigate = useNavigate()
  const botonRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const anterior = useRef<HTMLElement | null>(null)
  const uid = useId().replace(/:/g, '')
  const listaId = `${uid}-lista`
  const opcionId = (i: number) => `${uid}-op-${i}`
  const atajo = esMac ? '⌘K' : 'Ctrl K'

  const tokens = useMemo(() => tokenizar(q), [q])
  const conTexto = q.trim().length > 0
  const resultados = useMemo(() => (conTexto ? buscar(q, 8) : []), [q, conTexto])
  const hayResultados = resultados.length > 0

  const items: Item[] = hayResultados
    ? resultados.map((r) => ({ clave: `${r.tipo}-${r.ruta}-${r.seccion}-${r.titulo}`, titulo: r.titulo, migas: rutaLegible(r), resumen: r.resumen, url: destino(r), faq: r.tipo === 'faq' }))
    : SUGERENCIAS.map((s) => ({ clave: `sug-${s.ruta}-${s.seccion}`, titulo: s.pregunta, migas: rutaLegible(s), url: destino(s) }))

  const abrir = () => {
    anterior.current = (document.activeElement as HTMLElement) ?? botonRef.current
    setQ('')
    setActivo(0)
    setAbierto(true)
  }
  const cerrar = () => {
    setAbierto(false)
    const volver = anterior.current && document.contains(anterior.current) ? anterior.current : botonRef.current
    window.setTimeout(() => volver?.focus(), 0)
  }
  const elegir = (it: Item | undefined) => {
    if (!it) return
    setAbierto(false)
    navigate(it.url)
  }

  // Ctrl+K / ⌘K abre y cierra desde cualquier sitio
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (abierto) cerrar()
        else abrir()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Al abrir: foco en el campo y página de fondo sin scroll
  useEffect(() => {
    if (!abierto) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // foco inmediato y, por si el portal aún no está pintado, un reintento; sin requestAnimationFrame (no corre con la pestaña en segundo plano)
    inputRef.current?.focus()
    const t = window.setTimeout(() => inputRef.current?.focus(), 30)
    return () => {
      document.body.style.overflow = prev
      window.clearTimeout(t)
    }
  }, [abierto])

  // La opción activa siempre a la vista
  useEffect(() => {
    if (!abierto) return
    document.getElementById(opcionId(activo))?.scrollIntoView({ block: 'nearest' })
  }, [activo, abierto])

  const onKeyInput = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActivo((a) => (items.length ? (a + 1) % items.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActivo((a) => (items.length ? (a - 1 + items.length) % items.length : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      elegir(items[activo])
    }
  }

  // Esc cierra; Tab no sale del diálogo
  const onKeyPanel = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      cerrar()
      return
    }
    if (e.key === 'Tab' && panelRef.current) {
      const focos = Array.from(panelRef.current.querySelectorAll<HTMLElement>('input, button'))
      if (!focos.length) return
      const i = focos.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      const sig = e.shiftKey ? (i <= 0 ? focos.length - 1 : i - 1) : i === focos.length - 1 ? 0 : i + 1
      focos[sig].focus()
    }
  }

  return (
    <>
      <button
        ref={botonRef}
        type="button"
        className="bs-trigger"
        onClick={abrir}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-label={`Buscar en la web (${esMac ? '⌘K' : 'Ctrl+K'})`}
        title={`Buscar (${esMac ? '⌘K' : 'Ctrl+K'})`}
      >
        <span className="bs-ico" aria-hidden="true">
          🔍
        </span>
        <span className="bs-trigger-txt">Buscar…</span>
        <kbd className="bs-kbd" aria-hidden="true">
          {atajo}
        </kbd>
      </button>

      {abierto &&
        createPortal(
          <div
            className="bs-overlay"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) cerrar()
            }}
          >
            <div ref={panelRef} className="bs-panel" role="dialog" aria-modal="true" aria-labelledby={`${uid}-titulo`} onKeyDown={onKeyPanel}>
              <h2 id={`${uid}-titulo`} className="bs-sr">
                Buscar en la web
              </h2>
              <div className="bs-campo">
                <span className="bs-ico" aria-hidden="true">
                  🔍
                </span>
                <input
                  ref={inputRef}
                  autoFocus
                  type="text"
                  role="combobox"
                  aria-expanded={items.length > 0}
                  aria-controls={listaId}
                  aria-activedescendant={items.length ? opcionId(activo) : undefined}
                  aria-autocomplete="list"
                  aria-label="Buscar una sección o una pregunta"
                  placeholder="Busca un tema o una pregunta: ROI, Ágora, tripulación…"
                  autoComplete="off"
                  spellCheck={false}
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value)
                    setActivo(0)
                  }}
                  onKeyDown={onKeyInput}
                />
                <button type="button" className="bs-cerrar" onClick={cerrar} aria-label="Cerrar el buscador">
                  Esc
                </button>
              </div>

              <div className="bs-cuerpo">
                {conTexto && !hayResultados && (
                  <p className="bs-vacio">
                    <strong>Sin resultados.</strong> Prueba con otra palabra
                  </p>
                )}
                {!hayResultados && (
                  <div className="bs-grupo" id={`${uid}-sug`}>
                    Preguntas frecuentes en la sala
                  </div>
                )}
                <ul id={listaId} className="bs-lista" role="listbox" aria-label={hayResultados ? 'Resultados' : 'Preguntas frecuentes en la sala'}>
                  {items.map((it, i) => (
                    <li
                      key={it.clave}
                      id={opcionId(i)}
                      role="option"
                      aria-selected={i === activo}
                      className={`bs-op${i === activo ? ' on' : ''}${hayResultados ? '' : ' sug'}`}
                      onMouseMove={() => i !== activo && setActivo(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => elegir(it)}
                    >
                      <div className="bs-op-t">
                        {it.faq && <span className="bs-tag">Pregunta</span>}
                        <Resaltado texto={it.titulo} tokens={hayResultados ? tokens : []} />
                      </div>
                      <div className="bs-op-migas">{it.migas}</div>
                      {it.resumen && <div className="bs-op-res">{it.resumen}</div>}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bs-pie" aria-hidden="true">
                <span>
                  <kbd>↑</kbd>
                  <kbd>↓</kbd> moverse
                </span>
                <span>
                  <kbd>Enter</kbd> ir
                </span>
                <span>
                  <kbd>Esc</kbd> cerrar
                </span>
              </div>
              <div className="bs-sr" role="status" aria-live="polite">
                {conTexto ? (hayResultados ? `${resultados.length} resultados` : 'Sin resultados. Prueba con otra palabra') : ''}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
