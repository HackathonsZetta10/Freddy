// Presentación FredOnBoard (#/presentacion): lienzo 16:9 fijo, navegación por teclado, notas (N) y vista del orador (P)
// sincronizada por BroadcastChannel. La URL refleja la diapositiva (?d=3).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type RefObject } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'framer-motion'
import { DIAPOSITIVAS, type Diapositiva } from './diapositivas'
import { FerrySvg } from '../components/journey/Ferry'
import './presentacion.css'

const ANCHO = 1920
const ALTO = 1080
const CANAL = 'fredonboard-presentacion'
const TOTAL = DIAPOSITIVAS.length

type Pos = { d: number; p: number }
type Mensaje = { tipo: 'pos'; d: number; p: number } | { tipo: 'hola' }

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

/** «12:10» → segundos */
function segundos(t: string) {
  const [m, s] = t.trim().split(':').map((x) => parseInt(x, 10))
  return (m || 0) * 60 + (s || 0)
}
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/* ------------------------------------------------------------------ estado compartido */

/** Posición actual, sincronizada con la URL (?d=) y con la otra ventana (BroadcastChannel). */
function usePosicion(orador: boolean) {
  const [params, setParams] = useSearchParams()
  const [pos, setPos] = useState<Pos>(() => {
    const d = parseInt(params.get('d') ?? '1', 10)
    return { d: acotar(Number.isNaN(d) ? 0 : d - 1), p: 0 }
  })
  const canal = useRef<BroadcastChannel | null>(null)
  const posRef = useRef(pos)
  posRef.current = pos

  const ir = useCallback((n: Pos | null) => {
    if (!n) return
    const destino = { d: acotar(n.d), p: Math.max(0, Math.min(n.p, pasosDe(acotar(n.d)))) }
    setPos(destino)
    canal.current?.postMessage({ tipo: 'pos', ...destino } satisfies Mensaje)
  }, [])

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const c = new BroadcastChannel(CANAL)
    canal.current = c
    c.onmessage = (e: MessageEvent<Mensaje>) => {
      const m = e.data
      if (m?.tipo === 'pos') setPos({ d: acotar(m.d), p: Math.max(0, Math.min(m.p, pasosDe(acotar(m.d)))) })
      // La ventana principal manda: cuando se abre la vista del orador, le dice dónde está
      else if (m?.tipo === 'hola' && !orador) c.postMessage({ tipo: 'pos', ...posRef.current } satisfies Mensaje)
    }
    if (orador) c.postMessage({ tipo: 'hola' } satisfies Mensaje)
    else c.postMessage({ tipo: 'pos', ...posRef.current } satisfies Mensaje)
    return () => {
      c.close()
      canal.current = null
    }
  }, [orador])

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

/** Atajos comunes a las dos vistas. */
function useTeclado(pos: Pos, ir: (p: Pos | null) => void, extra: Record<string, () => void>) {
  const ref = useRef({ pos, ir, extra })
  ref.current = { pos, ir, extra }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ya atendida por un componente de la diapositiva (p. ej. el espacio pausa el anuncio de la 2)
      if (e.defaultPrevented) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      const { pos: p, ir: go, extra: x } = ref.current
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
      const k = e.key.toLowerCase()
      if (k === 'f') {
        e.preventDefault()
        alternarPantallaCompleta()
      } else if (x[k]) {
        e.preventDefault()
        x[k]()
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
function Lienzo({ pos, activa, animar, onClick }: { pos: Pos; activa: boolean; animar: boolean; onClick?: (e: ReactMouseEvent) => void }) {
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
                transition={{ duration: animar ? 0.45 : 0 }}
              >
                {s.contenido({ paso: pos.p, activa })}
              </motion.div>
            </AnimatePresence>
            {!s.sinPie && <Ruta d={pos.d} claro={s.tema === 'clara'} />}
          </div>
        </div>
      )}
    </div>
  )
}

function Notas({ s }: { s: Diapositiva }) {
  return (
    <div className="pr-notas">
      {s.notas.map((n, i) => (
        <p key={i}>
          {i === 0 && <span className="t">[{s.tiempo}]</span>}
          {n}
        </p>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ vista principal */

function VistaPrincipal() {
  const { pos, ir } = usePosicion(false)
  const [notas, setNotas] = useState(false)
  const [ayuda, setAyuda] = useState(true)
  const raiz = useRef<HTMLDivElement>(null)

  const abrirOrador = useCallback(() => {
    const url = `${window.location.href.split('#')[0]}#/presentacion?orador=1&d=${pos.d + 1}`
    window.open(url, 'fredonboard-orador', 'popup,width=1280,height=820')
  }, [pos.d])

  useTeclado(pos, ir, { n: () => setNotas((v) => !v), p: abrirOrador })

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
      <Lienzo pos={pos} activa animar onClick={alClic} />
      <div className={`pr-ayuda${ayuda ? '' : ' oculta'}`} aria-hidden>
        → / espacio: avanzar (en el anuncio, espacio pausa) · ← retroceder · F pantalla completa · N notas · P vista del orador
      </div>
      {notas && (
        <aside className="pr-notas-over" aria-label="Notas del orador">
          <h2>
            <span>
              Notas · {pos.d + 1}/{TOTAL} · {s.titulo}
              {s.pasos > 0 && ` · paso ${pos.p}/${s.pasos}`}
            </span>
            <span>N para ocultar</span>
          </h2>
          <Notas s={s} />
        </aside>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ vista del orador */

function VistaOrador() {
  const { pos, ir } = usePosicion(true)
  // Cronómetro: arranca al abrir la vista; se puede pausar y reiniciar
  const [acumulado, setAcumulado] = useState(0)
  const [desde, setDesde] = useState<number | null>(() => Date.now())
  const [, setTic] = useState(0)
  useEffect(() => {
    const t = window.setInterval(() => setTic((x) => x + 1), 500)
    return () => window.clearInterval(t)
  }, [])
  const transcurrido = (acumulado + (desde ? Date.now() - desde : 0)) / 1000
  const pausar = () => {
    if (desde) {
      setAcumulado((a) => a + Date.now() - desde)
      setDesde(null)
    } else setDesde(Date.now())
  }
  const reiniciar = () => {
    setAcumulado(0)
    setDesde(desde ? Date.now() : null)
  }

  useTeclado(pos, ir, {})

  useEffect(() => {
    const antes = document.title
    document.title = 'FredOnBoard · Vista del orador'
    return () => {
      document.title = antes
    }
  }, [])

  const s = DIAPOSITIVAS[pos.d]
  const sig = siguiente(pos)
  const fin = segundos(s.tiempo.split('–')[1] ?? '15:00')
  const tarde = transcurrido > fin

  return (
    <MotionConfig reducedMotion="always">
      <div className="pr-orador">
        <div className="pr-or-barra">
          <span className="titulo">
            Vista del orador · {pos.d + 1}/{TOTAL}
            {s.pasos > 0 && ` · paso ${pos.p}/${s.pasos}`}
          </span>
          <span className={`pr-crono${tarde ? ' tarde' : ''}`} aria-live="off">
            {mmss(transcurrido)}
            <small>
              objetivo {s.tiempo} · total {DIAPOSITIVAS[TOTAL - 1].tiempo.split('–')[1] ?? '16:00'}
            </small>
          </span>
          <button type="button" onClick={pausar}>
            {desde ? 'Pausar' : 'Reanudar'}
          </button>
          <button type="button" onClick={reiniciar}>
            Reiniciar
          </button>
          <button type="button" onClick={() => ir(anterior(pos))} aria-label="Anterior">
            ← Anterior
          </button>
          <button type="button" onClick={() => ir(siguiente(pos))} aria-label="Siguiente">
            Siguiente →
          </button>
        </div>
        <div className="pr-or-col">
          <div className="pr-or-etq">
            <span>Actual · {s.titulo}</span>
            <span>clic para avanzar</span>
          </div>
          <div
            className="pr-mini actual"
            onClickCapture={(e) => {
              e.preventDefault()
              e.stopPropagation()
              ir(siguiente(pos))
            }}
          >
            <Lienzo pos={pos} activa={false} animar={false} />
          </div>
          <div className="pr-or-lista" role="group" aria-label="Ir a la diapositiva">
            {DIAPOSITIVAS.map((x, i) => (
              <button key={x.id} type="button" className={i === pos.d ? 'on' : ''} title={x.titulo} onClick={() => ir({ d: i, p: 0 })}>
                {i + 1}
              </button>
            ))}
          </div>
        </div>
        <div className="pr-or-col">
          <div className="pr-or-etq">
            <span>{sig ? (sig.d === pos.d ? 'Siguiente clic' : `Siguiente · ${DIAPOSITIVAS[sig.d].titulo}`) : 'Fin'}</span>
          </div>
          {sig ? (
            <div
              className="pr-mini"
              onClickCapture={(e) => {
                e.preventDefault()
                e.stopPropagation()
                ir(sig)
              }}
            >
              <Lienzo pos={sig} activa={false} animar={false} />
            </div>
          ) : (
            <div className="pr-mini pr-mini-fin">Fin de la presentación · Demo Day</div>
          )}
          <div className="pr-or-notas">
            <h3>{s.titulo}</h3>
            <Notas s={s} />
          </div>
        </div>
      </div>
    </MotionConfig>
  )
}

/* ------------------------------------------------------------------ página */

export default function Presentacion() {
  const [params] = useSearchParams()
  const orador = params.get('orador') === '1'
  useEffect(() => {
    if (orador) return
    const antes = document.title
    document.title = 'FredOnBoard · Presentación'
    return () => {
      document.title = antes
    }
  }, [orador])
  return <MotionConfig reducedMotion="user">{orador ? <VistaOrador /> : <VistaPrincipal />}</MotionConfig>
}
