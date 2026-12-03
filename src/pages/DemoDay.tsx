// Demo Day (#/demoday): QR para que el público pida desde el móvil y la Barra y el Manager del prototipo en vivo, para proyectar en 16:9.
// Se carga aparte (lazy en App.tsx) porque arrastra el store del prototipo y el cliente de Supabase.
import { useEffect, useRef, useState, type FormEvent, type PointerEvent as RPointerEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useConexion, reiniciarDemo, type Conexion } from '../proto/vivo'
import { VELOCIDADES, etiquetaVelocidad, fase, horaDe, irAFase, resetDemo, setAjustes, setViaje, useProtoState, type Fase } from '../proto/store'
import { FASES } from '../proto/shared'
import './demoday.css'

type Vista = 'ambas' | 'barra' | 'manager'

const PANTALLAS = {
  barra: { titulo: 'Barra', disp: 'tablet de cafetería', src: '#/app/barra?embed=1', ancho: 1024, alto: 700, marco: 'dd-tablet' },
  manager: { titulo: 'Manager', disp: 'escritorio', src: '#/app/manager?embed=1', ancho: 1280, alto: 800, marco: 'dd-desk' },
} as const

const VISTAS: [Vista, string][] = [
  ['ambas', 'Barra + Manager'],
  ['barra', 'Solo Barra'],
  ['manager', 'Solo Manager'],
]

const CONEXION: Record<Conexion, { texto: string; clase: string }> = {
  vivo: { texto: 'En directo', clase: 'vivo' },
  'sin-conexion': { texto: 'Sin conexión', clase: 'sin' },
  local: { texto: 'Modo local', clase: 'local' },
}

function useMovil(max = 900) {
  const q = `(max-width: ${max}px)`
  const [v, setV] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setV(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [q])
  return v
}

/**
 * iframe a su tamaño "real" (ancho × alto virtuales) escalado para caber entero en la caja que lo contiene,
 * sin deformarse. Misma idea que `Escalado` de ProtoShell, pero ajustando a ancho y alto a la vez.
 */
function Escalado({ titulo, src, ancho, alto }: { titulo: string; src: string; ancho: number; alto: number }) {
  const caja = useRef<HTMLDivElement>(null)
  const [escala, setEscala] = useState(0)
  useEffect(() => {
    const el = caja.current
    if (!el) return
    const medir = () => {
      // clientWidth/Height incluyen el padding de la caja (reservado para el borde del marco): se descuenta
      const cs = getComputedStyle(el)
      const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      const h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      if (w > 0 && h > 0) setEscala(Math.min(w / ancho, h / alto))
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ancho, alto])
  return (
    <div ref={caja} className="dd-caja">
      <div className="dd-escalado" style={{ width: ancho * escala, height: alto * escala, visibility: escala ? 'visible' : 'hidden' }}>
        <iframe title={titulo} src={src} style={{ width: ancho, height: alto, transform: `scale(${escala})` }} />
      </div>
    </div>
  )
}

function Pantalla({ id, soloVivo }: { id: keyof typeof PANTALLAS; soloVivo: boolean }) {
  const p = PANTALLAS[id]
  const src = soloVivo ? `${p.src}&solovivo=1` : p.src
  return (
    <section className="dd-pantalla">
      <div className="dd-label">
        {p.titulo} <span>· {p.disp}</span>
      </div>
      <div className={`dd-marco ${p.marco}`}>
        <Escalado key={src} titulo={p.titulo} src={src} ancho={p.ancho} alto={p.alto} />
      </div>
    </section>
  )
}

/** Etiquetas de los saltos de fase en Demo Day (los ids salen de FASES del prototipo; «Llegado» no tiene botón). */
const ETIQUETA_FASE: Partial<Record<Fase, string>> = {
  antes: 'Antes de embarcar',
  embarque: 'Embarque',
  navegando: 'Travesía',
  llegando: 'Atracando',
}
const SALTOS = FASES.filter((x) => ETIQUETA_FASE[x.id])

/** Velocidad del reloj (incluida la pausa) y saltos de fase del viaje simulado; llegan a los iframes por el store compartido. */
function Tiempo() {
  const s = useProtoState()
  const f = fase(s)
  const nombreFase = ETIQUETA_FASE[f] ?? FASES.find((x) => x.id === f)?.l ?? f
  return (
    <div className="dd-ctrl dd-tiempo">
      <div>
        <b>Tiempo y fase del viaje</b>
        <span>
          {nombreFase} · {horaDe(s, s.viaje.minuto)}
          {s.viaje.velocidad === 0 ? ' · reloj en pausa' : ''}
        </span>
      </div>
      <div className="dd-tiempo-grupos">
        <div className="dd-tiempo-grupo">
          <small>Velocidad</small>
          <div className="tabs" role="group" aria-label="Velocidad del reloj">
            {VELOCIDADES.map((v) => (
              <button key={v} type="button" aria-pressed={s.viaje.velocidad === v} className={s.viaje.velocidad === v ? 'on' : ''} onClick={() => setViaje({ velocidad: v })}>
                {etiquetaVelocidad(v)}
              </button>
            ))}
          </div>
        </div>
        <div className="dd-tiempo-grupo">
          <small>Saltar a</small>
          <div className="tabs" role="group" aria-label="Fase del viaje">
            {SALTOS.map((x) => (
              <button key={x.id} type="button" aria-pressed={f === x.id} className={f === x.id ? 'on' : ''} onClick={() => irAFase(x.id)}>
                {ETIQUETA_FASE[x.id]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function Vaciar({ conexion }: { conexion: Conexion }) {
  const [pin, setPin] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [res, setRes] = useState<{ ok: boolean; mensaje: string } | null>(null)
  const local = conexion === 'local'
  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!pin || enviando || local) return
    setEnviando(true)
    const r = await reiniciarDemo(pin)
    setEnviando(false)
    setRes(r)
    if (r.ok) setPin('')
  }
  return (
    <form className="dd-ctrl" onSubmit={enviar}>
      <div>
        <b>Vaciar demo</b>
        <span>{local ? 'No disponible en modo local' : 'Borra los pedidos y alias del público (pide el PIN)'}</span>
      </div>
      <div className="dd-vaciar">
        <input
          type="password"
          inputMode="numeric"
          autoComplete="off"
          placeholder="PIN"
          aria-label="PIN para vaciar la demo"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          disabled={local}
        />
        <button type="submit" className="btn ghost sm" disabled={local || !pin || enviando}>
          {enviando ? 'Vaciando…' : 'Vaciar'}
        </button>
      </div>
      {res && (
        <span className={`dd-res ${res.ok ? 'ok' : 'ko'}`} role="status">
          {res.mensaje}
        </span>
      )}
    </form>
  )
}

type Esquina = 'br' | 'bl' | 'tl' | 'tr'
const ESQUINAS: Esquina[] = ['br', 'bl', 'tl', 'tr']
const NOMBRE_ESQUINA: Record<Esquina, string> = { br: 'inferior derecha', bl: 'inferior izquierda', tl: 'superior izquierda', tr: 'superior derecha' }
const leerEsquina = (): Esquina => {
  const v = localStorage.getItem('dd-qrf-esquina') as Esquina | null
  return v && ESQUINAS.includes(v) ? v : 'br'
}

/**
 * QR flotante sobre los iframes (va dentro de la zona que pasa a pantalla completa, así se ve también en Fullscreen).
 * Se oculta con un fundido mientras el QR grande de la cabecera está en pantalla. Minimizable (botón o tecla Q)
 * y movible a cualquiera de las cuatro esquinas: arrastrándolo (se ajusta a la esquina más cercana) o con el botón ⤡.
 */
function QrFlotante({ url, visible }: { url: string; visible: boolean }) {
  const [minimizado, setMinimizado] = useState(() => localStorage.getItem('dd-qrf-min') === '1')
  const [esquina, setEsquina] = useState<Esquina>(leerEsquina)
  const [arrastre, setArrastre] = useState<{ dx: number; dy: number } | null>(null)
  const inicio = useRef<{ x: number; y: number; id: number } | null>(null)
  const tarjeta = useRef<HTMLDivElement>(null)

  useEffect(() => localStorage.setItem('dd-qrf-min', minimizado ? '1' : '0'), [minimizado])
  useEffect(() => localStorage.setItem('dd-qrf-esquina', esquina), [esquina])

  // Tecla Q: alterna minimizado (ignorada si se está escribiendo o con modificadores)
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'q' && e.key !== 'Q') return
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      setMinimizado((m) => !m)
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])

  const movido = useRef<{ dx: number; dy: number } | null>(null)
  const siguienteEsquina = () => setEsquina((e) => ESQUINAS[(ESQUINAS.indexOf(e) + 1) % ESQUINAS.length])

  // Arrastre con puntero (ratón o táctil): se captura el puntero para que los iframes no se lo "coman"
  const alPulsar = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return
    // sin esto el navegador empieza a seleccionar texto al arrastrar y pinta la tarjeta con el color de selección
    e.preventDefault()
    window.getSelection()?.removeAllRanges()
    inicio.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const alMover = (e: RPointerEvent<HTMLDivElement>) => {
    const i = inicio.current
    if (!i || i.id !== e.pointerId) return
    const dx = e.clientX - i.x
    const dy = e.clientY - i.y
    if (movido.current || Math.hypot(dx, dy) > 6) {
      movido.current = { dx, dy }
      setArrastre({ dx, dy })
    }
  }
  const alSoltar = (e: RPointerEvent<HTMLDivElement>) => {
    const i = inicio.current
    if (!i || i.id !== e.pointerId) return
    inicio.current = null
    const m = movido.current
    movido.current = null
    const el = tarjeta.current
    const zona = el?.offsetParent as HTMLElement | null
    if (m && el && zona) {
      // posición final = la de reposo + el desplazamiento (vale aunque React aún no haya pintado el último movimiento)
      const r0 = el.getBoundingClientRect()
      const r = { left: r0.left + (m.dx - (arrastre?.dx ?? 0)), top: r0.top + (m.dy - (arrastre?.dy ?? 0)), width: r0.width, height: r0.height }
      const z = zona.getBoundingClientRect()
      const cx = r.left + r.width / 2 - z.left
      const cy = r.top + r.height / 2 - z.top
      const abajo = cy > z.height / 2
      const dcha = cx > z.width / 2
      setEsquina(abajo ? (dcha ? 'br' : 'bl') : dcha ? 'tr' : 'tl')
    }
    setArrastre(null)
  }

  return (
    <div
      ref={tarjeta}
      className={`dd-qrf ${esquina}${visible ? ' on' : ''}${minimizado ? ' min' : ''}${arrastre ? ' arrastrando' : ''}`}
      style={arrastre ? { transform: `translate(${arrastre.dx}px, ${arrastre.dy}px)` } : undefined}
      onPointerDown={alPulsar}
      onPointerMove={alMover}
      onPointerUp={alSoltar}
      onPointerCancel={alSoltar}
    >
      {minimizado ? (
        <button type="button" className="dd-qrf-pill" aria-label="Mostrar el QR para pedir (tecla Q)" aria-expanded={false} onClick={() => setMinimizado(false)}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="currentColor">
            <path d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm8-2h2v2h-2v-2zm2 2h2v2h-2v-2zm2-2h2v2h-2v-2zm2 2h2v2h-2v-2zm-6 2h2v2h-2v-2zm2 2h2v2h-2v-2zm2-2h2v2h-2v-2zm2 2h2v2h-2v-2z" />
          </svg>
          QR
        </button>
      ) : (
        <>
          <div className="dd-qrf-bar">
            <b>Escaneen y pidan</b>
            <button type="button" aria-label={`Mover el QR a otra esquina (ahora ${NOMBRE_ESQUINA[esquina]})`} onClick={siguienteEsquina}>
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
              </svg>
            </button>
            <button type="button" aria-label="Minimizar el QR (tecla Q)" aria-expanded onClick={() => setMinimizado(true)}>
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                <path d="M5 12h14" />
              </svg>
            </button>
          </div>
          <div className="dd-qrf-img" role="img" aria-label="Código QR para pedir desde el móvil en la demo en directo">
            <QRCodeSVG value={url} size={200} fgColor="#0b3478" style={{ width: '100%', height: 'auto', display: 'block' }} />
          </div>
          {/* la pista va dentro de la tarjeta (un title nativo tapaba la parte de abajo del QR) */}
          <span className="dd-qrf-pista" aria-hidden>Arrastra para moverlo · Q minimiza</span>
        </>
      )}
    </div>
  )
}

export default function DemoDay() {
  const urlVivo = window.location.href.split('#')[0] + '#/app/vivo'
  const conexion = useConexion()
  const bot = useProtoState().ajustes.bot
  const movil = useMovil()
  const [vista, setVista] = useState<Vista>('ambas')
  const escenario = useRef<HTMLDivElement>(null)
  const [pantallaCompleta, setPantallaCompleta] = useState(false)
  const [confNueva, setConfNueva] = useState(false)
  // Demo Day muestra por defecto SOLO los pedidos del público (en directo): sin simulados en barra ni manager, y el bot pausado
  const [soloVivo, setSoloVivo] = useState(() => localStorage.getItem('dd-solovivo') !== '0')
  useEffect(() => {
    localStorage.setItem('dd-solovivo', soloVivo ? '1' : '0')
    if (soloVivo) setAjustes({ bot: false })
  }, [soloVivo])

  useEffect(() => {
    const f = () => setPantallaCompleta(document.fullscreenElement === escenario.current)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])

  // QR grande de la cabecera: mientras se vea (al menos la mitad), el flotante se oculta para no duplicarlo
  const qrCabecera = useRef<HTMLDivElement>(null)
  const [cabeceraVisible, setCabeceraVisible] = useState(true)
  useEffect(() => {
    const el = qrCabecera.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setCabeceraVisible(false)
      return
    }
    const io = new IntersectionObserver(([e]) => setCabeceraVisible(e.isIntersecting), { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // en móvil, una sola vista a la vez
  const vistaReal: Vista = movil && vista === 'ambas' ? 'barra' : vista
  const vistas = movil ? VISTAS.filter(([v]) => v !== 'ambas') : VISTAS
  const est = CONEXION[conexion]

  const alternarPantallaCompleta = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void escenario.current?.requestFullscreen?.().catch(() => {})
  }

  return (
    <div className="dd">
      <div className="page-head dd-head">
        <div className="dd-intro">
          <div className="eyebrow">Demo en vivo · Prototipo</div>
          <h1>Demo Day · FredOnBoard en directo</h1>
          <p>
            Escaneen el QR, entren con un alias y hagan su pedido desde el móvil: aparece al momento en la barra de la cafetería y en el panel del manager, aquí debajo.
          </p>
          <span className={`dd-estado ${est.clase}`}>
            <i aria-hidden />
            {est.texto}
          </span>
        </div>
        <div ref={qrCabecera} className="dd-qr">
          <div className="dd-qr-img">
            <QRCodeSVG value={urlVivo} size={240} fgColor="#0b3478" style={{ width: '100%', height: 'auto', display: 'block' }} />
          </div>
          <b>Escaneen y pidan · solo con un alias</b>
        </div>
      </div>

      <div className="dd-escenario">
        <div className="dd-toolbar">
          <div className="tabs" role="tablist" aria-label="Vista">
            {vistas.map(([v, label]) => (
              <button key={v} role="tab" aria-selected={vistaReal === v} className={vistaReal === v ? 'on' : ''} onClick={() => setVista(v)}>
                {label}
              </button>
            ))}
          </div>
          <label className="dd-solovivo">
            <button type="button" role="switch" aria-checked={soloVivo} aria-label="Solo pedidos en directo" className={`dd-switch${soloVivo ? ' on' : ''}`} onClick={() => setSoloVivo(!soloVivo)}>
              <i />
            </button>
            <span>
              <b>Solo pedidos en directo</b>
              <small>{soloVivo ? 'Bot pausado · sin pedidos simulados' : 'También se ven los pedidos simulados'}</small>
            </span>
          </label>
          <a className="btn light sm" href="#/presentacion">Presentación</a>
          <button type="button" className="btn light sm" onClick={alternarPantallaCompleta}>
            {pantallaCompleta ? 'Salir de pantalla completa' : 'Pantalla completa'}
          </button>
        </div>
        <div ref={escenario} className={`dd-zona v-${vistaReal}`}>
          {vistaReal !== 'manager' && <Pantalla id="barra" soloVivo={soloVivo} />}
          {vistaReal !== 'barra' && <Pantalla id="manager" soloVivo={soloVivo} />}
          {pantallaCompleta && (
            <button type="button" className="dd-salir" onClick={alternarPantallaCompleta}>
              Salir
            </button>
          )}
          <QrFlotante url={urlVivo} visible={pantallaCompleta || !cabeceraVisible} />
        </div>
      </div>

      <details className="card flat dd-controles">
        <summary>Controles de la demo</summary>
        <div className="dd-ctrls">
          <Tiempo />
          <div className="dd-ctrl">
            <div>
              <b>Otros pasajeros pidiendo (bot)</b>
              <span>{bot ? 'Generando pedidos de otros pasajeros' : 'Detenido: solo entran pedidos reales'}</span>
            </div>
            <button type="button" role="switch" aria-checked={bot} aria-label="Otros pasajeros pidiendo (bot)" className={`dd-switch${bot ? ' on' : ''}`} onClick={() => setAjustes({ bot: !bot })}>
              <i />
            </button>
          </div>
          <Vaciar conexion={conexion} />
          <div className="dd-ctrl">
            <div>
              <b>Nueva travesía</b>
              <span>Vuelve al puerto de salida y reinicia el viaje simulado</span>
            </div>
            {confNueva ? (
              <div className="dd-vaciar">
                <button type="button" className="btn primary sm" onClick={() => (resetDemo(), setConfNueva(false))}>
                  Confirmar
                </button>
                <button type="button" className="btn light sm" onClick={() => setConfNueva(false)}>
                  Cancelar
                </button>
              </div>
            ) : (
              <button type="button" className="btn ghost sm" onClick={() => setConfNueva(true)}>
                Nueva travesía
              </button>
            )}
          </div>
        </div>
      </details>
    </div>
  )
}
