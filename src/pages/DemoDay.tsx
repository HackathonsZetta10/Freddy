// Demo Day (#/demoday): QR para que el público pida desde el móvil y la Barra y el Manager del prototipo en vivo, para proyectar en 16:9.
// Se carga aparte (lazy en App.tsx) porque arrastra el store del prototipo y el cliente de Supabase.
import { useEffect, useRef, useState, type FormEvent } from 'react'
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
            Escanea el QR, entra con un alias y haz tu pedido desde el móvil: aparece al momento en la barra de la cafetería y en el panel del manager, que ves aquí debajo.
          </p>
          <span className={`dd-estado ${est.clase}`}>
            <i aria-hidden />
            {est.texto}
          </span>
        </div>
        <div className="dd-qr">
          <div className="dd-qr-img">
            <QRCodeSVG value={urlVivo} size={240} fgColor="#0b3478" style={{ width: '100%', height: 'auto', display: 'block' }} />
          </div>
          <b>Escanea y pide · solo con un alias</b>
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
