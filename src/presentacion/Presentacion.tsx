// Presentación FredOnBoard (#/presentacion): lienzo 16:9 fijo y navegación por teclado y clic.
// La URL refleja la diapositiva (?d=3).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type RefObject } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion'
import { DIAPOSITIVAS, type Diapositiva } from './diapositivas'
import { FerrySvg } from '../components/journey/Ferry'
import './presentacion.css'

const ANCHO = 1920
const ALTO = 1080
const TOTAL = DIAPOSITIVAS.length

type Pos = { d: number; p: number }

const acotar = (d: number) => Math.min(TOTAL - 1, Math.max(0, d))
const pasosDe = (d: number) => DIAPOSITIVAS[d]?.pasos ?? 0

function siguiente({ d, p }: Pos): Pos | null {
  if (p < pasosDe(d)) return { d, p: p + 1 }
  if (d < TOTAL - 1) return { d: d + 1, p: 0 }
  return null
}
function anterior({ d, p }: Pos): Pos | null {
  if (p > 0) return { d, p: p - 1 }
  if (d > 0) return { d: d - 1, p: pasosDe(d - 1) }
  return null
}

/* ------------------------------------------------------------------ estado */

/** Posición actual, sincronizada con la URL (?d=). */
function usePosicion() {
  const [params, setParams] = useSearchParams()
  const [pos, setPos] = useState<Pos>(() => {
    const d = parseInt(params.get('d') ?? '1', 10)
    return { d: acotar(Number.isNaN(d) ? 0 : d - 1), p: 0 }
  })

  const ir = useCallback((n: Pos | null) => {
    if (!n) return
    const destino = { d: acotar(n.d), p: Math.max(0, Math.min(n.p, pasosDe(acotar(n.d)))) }
    setPos(destino)
  }, [])

  // La URL refleja la diapositiva (1-based)
  useEffect(() => {
    setParams(
      (prev) => {
        if (prev.get('d') === String(pos.d + 1)) return prev
        const n = new URLSearchParams(prev)
        n.set('d', String(pos.d + 1))
        return n
      },
      { replace: true },
    )
  }, [pos.d, setParams])

  return { pos, ir }
}

function alternarPantallaCompleta() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  else document.documentElement.requestFullscreen?.().catch(() => {})
}

/** Atajos de teclado: avanzar, retroceder, Inicio/Fin y F (pantalla completa). */
function useTeclado(pos: Pos, ir: (p: Pos | null) => void) {
  const ref = useRef({ pos, ir })
  ref.current = { pos, ir }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ya atendida por un componente de la diapositiva (p. ej. el espacio pausa el anuncio de la 2)
      if (e.defaultPrevented) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      const { pos: p, ir: go } = ref.current
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
        case ' ':
          e.preventDefault()
          go(siguiente(p))
          return
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
          e.preventDefault()
          go(anterior(p))
          return
        case 'Home':
          e.preventDefault()
          go({ d: 0, p: 0 })
          return
        case 'End':
          e.preventDefault()
          go({ d: TOTAL - 1, p: pasosDe(TOTAL - 1) })
          return
      }
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        alternarPantallaCompleta()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

/** Factor de escala para que 1920×1080 quepa en el contenedor. */
function useEscala(ref: RefObject<HTMLElement>) {
  const [esc, setEsc] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const medir = () => {
      const r = el.getBoundingClientRect()
      setEsc(Math.min(r.width / ANCHO, r.height / ALTO))
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return esc
}

/* ------------------------------------------------------------------ piezas visuales */

/** Olas azules del pie (dos capas). */
function Olas({ claro }: { claro: boolean }) {
  const onda = (y: number, a: number, l: number, fase: number) => {
    let d = `M0 ${y}`
    for (let x = 0; x < ANCHO + l; x += l) d += ` Q${x + l / 4 + fase} ${y - a} ${x + l / 2 + fase} ${y} T${x + l + fase} ${y}`
    return `${d} V40 H0Z`
  }
  return (
    <svg viewBox={`0 0 ${ANCHO} 40`} preserveAspectRatio="none" aria-hidden focusable="false">
      <path d={onda(18, 8, 120, 0)} fill={claro ? '#cfe0f5' : 'rgba(31, 91, 181, .45)'} />
      <path d={onda(28, 6, 90, 30)} fill={claro ? '#a9c6ea' : 'rgba(31, 91, 181, .8)'} />
    </svg>
  )
}

/** Pie de todas las diapositivas: ruta Santa Cruz → Agaete con un barco que avanza según el progreso. */
function Ruta({ d, claro }: { d: number; claro: boolean }) {
  const prog = TOTAL > 1 ? d / (TOTAL - 1) : 0
  const quieto = !!useReducedMotion()
  return (
    <div className={`pr-ruta${claro ? ' claro' : ''}`} aria-hidden>
      <span className="puerto izq">Santa Cruz</span>
      <span className="puerto der">Agaete</span>
      <div className="carril">
        <div className="linea" />
        <motion.div className="hecho" initial={false} animate={{ width: `${prog * 100}%` }} transition={quieto ? { duration: 0 } : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
        {DIAPOSITIVAS.map((s, i) => (
          <span key={s.id} className={`punto${i > d ? ' pend' : ''}`} style={{ left: `${(i / (TOTAL - 1)) * 100}%` }} />
        ))}
        <motion.div className="barco" initial={false} animate={{ left: `${prog * 100}%` }} transition={quieto ? { duration: 0 } : { type: 'spring', stiffness: 60, damping: 18 }}>
          <FerrySvg />
        </motion.div>
      </div>
      <div className="olas">
        <Olas claro={claro} />
      </div>
      <span className="contador">
        {d + 1} / {TOTAL}
      </span>
    </div>
  )
}

/** Lienzo 1920×1080 escalado al contenedor. */
function Lienzo({ pos, onClick }: { pos: Pos; onClick?: (e: ReactMouseEvent) => void }) {
  const cont = useRef<HTMLDivElement>(null)
  const esc = useEscala(cont)
  const s: Diapositiva = DIAPOSITIVAS[pos.d]
  return (
    <div ref={cont} className="pr-escala">
      {esc > 0 && (
        <div className="pr-marco" style={{ width: ANCHO * esc, height: ALTO * esc }}>
          <div className="pr-lienzo" style={{ transform: `scale(${esc})` }} onClick={onClick}>
            <AnimatePresence initial={false}>
              <motion.div
                key={pos.d}
                className={`pr-pantalla t-${s.tema}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45 }}
              >
                {s.contenido({ paso: pos.p, activa: true })}
              </motion.div>
            </AnimatePresence>
            {!s.sinPie && <Ruta d={pos.d} claro={s.tema === 'clara'} />}
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ vista principal */

function VistaPrincipal() {
  const { pos, ir } = usePosicion()
  const [ayuda, setAyuda] = useState(true)
  const raiz = useRef<HTMLDivElement>(null)

  useTeclado(pos, ir)

  useEffect(() => {
    raiz.current?.focus()
    const t = window.setTimeout(() => setAyuda(false), 5000)
    return () => window.clearTimeout(t)
  }, [])

  const alClic = (e: ReactMouseEvent) => {
    if ((e.target as HTMLElement).closest('a, button, input, select, textarea')) return
    ir(siguiente(pos))
  }

  const s = DIAPOSITIVAS[pos.d]
  return (
    <div ref={raiz} className="pr-raiz" tabIndex={-1} aria-roledescription="presentación" aria-label={`Diapositiva ${pos.d + 1} de ${TOTAL}: ${s.titulo}`}>
      <Lienzo pos={pos} onClick={alClic} />
      <div className={`pr-ayuda${ayuda ? '' : ' oculta'}`} aria-hidden>
        → / espacio: avanzar (en el anuncio, espacio pausa) · ← retroceder · F pantalla completa
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ página */

export default function Presentacion() {
  useEffect(() => {
    const antes = document.title
    document.title = 'FredOnBoard · Presentación'
    return () => {
      document.title = antes
    }
  }, [])
  return (
    <MotionConfig reducedMotion="user">
      <VistaPrincipal />
    </MotionConfig>
  )
}
