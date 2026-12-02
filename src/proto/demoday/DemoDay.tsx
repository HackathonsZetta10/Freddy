/**
 * Pantalla Demo Day (#/app/demoday), a pantalla completa para proyectar en 16:9: pedidos en vivo de Supabase.
 *  - Los pedidos en vivo viven SOLO aquí: se avanzan a mano (setEstado) y no dependen del reloj del viaje.
 *  - Cabecera con QR a #/app/vivo, contador y estado de conexión. Columnas Recibido / Preparando / Listo / Entregado.
 *  - Destello y pitido al entrar un pedido nuevo. Moderación con «ocultar» (dos toques).
 *  - Panel plegable: bot de pedidos, sonido y «Vaciar demo» con PIN (reiniciarDemo).
 *  - Sin Supabase (modo local) se muestra igual, con las columnas vacías y un aviso.
 */
import './demoday.css'
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'framer-motion'
import { QRCodeSVG } from 'qrcode.react'
import { EstadoPedido, Producto, eur, setAjustes, useProtoState } from '../store'
import { conectarVivo, hayVivo, ocultar, reiniciarDemo, setEstado, useConexion, usePedidosVivo, type FilaPedido } from '../vivo'
import { FullscreenButton, useToast } from '../shared'
import { CAF_CORTO, pitar, useNow, useSilencio } from '../barra/util'

type Columna = Exclude<EstadoPedido, 'cancelado'>
const COLUMNAS: { id: Columna; l: string }[] = [
  { id: 'recibido', l: 'Recibido' },
  { id: 'preparando', l: 'Preparando' },
  { id: 'listo', l: 'Listo' },
  { id: 'entregado', l: 'Entregado' },
]
const SIGUIENTE: Partial<Record<EstadoPedido, { estado: EstadoPedido; l: string }>> = {
  recibido: { estado: 'preparando', l: 'Empezar' },
  preparando: { estado: 'listo', l: 'Listo' },
  listo: { estado: 'entregado', l: 'Entregar' },
}
const CONEXION_LABEL = { vivo: 'En directo', 'sin-conexion': 'Sin conexión', local: 'Modo local' } as const

const msDe = (iso: string) => {
  const t = Date.parse(iso)
  return Number.isFinite(t) ? t : Date.now()
}
function haceCuanto(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 5) return 'ahora'
  if (s < 60) return `hace ${s} s`
  const m = Math.floor(s / 60)
  if (m < 60) return `hace ${m} min`
  return `hace ${Math.floor(m / 60)} h`
}

/**
 * Pedidos nuevos para destello, pitido y aviso accesible. Como usePedidosNuevos de la barra, pero con FilaPedido
 * y sin avisar de los que ya existían al abrir la pantalla (la carga inicial llega después del primer render).
 */
function useNuevosVivo(filas: FilaPedido[], silencio: boolean) {
  const montaje = useRef(Date.now())
  const vistos = useRef(new Set<number>())
  const [fresh, setFresh] = useState<Set<number>>(new Set())
  const [anuncio, setAnuncio] = useState('')
  useEffect(() => {
    const nuevos: FilaPedido[] = []
    for (const f of filas) {
      if (vistos.current.has(f.numero)) continue
      vistos.current.add(f.numero)
      if (msDe(f.creado_en) >= montaje.current - 3000) nuevos.push(f)
    }
    if (!nuevos.length) return
    const ids = nuevos.map((f) => f.numero)
    setFresh((s) => new Set([...s, ...ids]))
    window.setTimeout(() => setFresh((s) => new Set([...s].filter((x) => !ids.includes(x)))), 2800)
    setAnuncio(nuevos.length === 1 ? `Nuevo pedido número ${nuevos[0].numero}, ${nuevos[0].alias}` : `${nuevos.length} pedidos nuevos`)
    if (!silencio) pitar()
  }, [filas, silencio])
  return { fresh, anuncio }
}

export default function DemoDay() {
  useEffect(() => conectarVivo(), [])
  const todas = usePedidosVivo()
  const filas = useMemo(() => todas.filter((f) => !f.oculto), [todas])
  const conexion = useConexion()
  const productos = useProtoState().productos
  const [silencio, toggleSilencio] = useSilencio()
  const { fresh, anuncio } = useNuevosVivo(filas, silencio)
  const now = useNow(1000)
  const urlVivo = `${window.location.href.split('#')[0]}#/app/vivo`

  const porColumna = useMemo(() => {
    const m: Record<Columna, FilaPedido[]> = { recibido: [], preparando: [], listo: [], entregado: [] }
    for (const f of filas) if (f.estado !== 'cancelado' && m[f.estado]) m[f.estado].push(f)
    m.entregado.reverse() // los últimos entregados arriba
    return m
  }, [filas])
  const cancelados = useMemo(() => filas.filter((f) => f.estado === 'cancelado'), [filas])
  const nPedidos = filas.length

  return (
    <MotionConfig reducedMotion="user">
      <div className="fob dd-root">
        <div className="dd-sr" role="status" aria-live="polite">
          {anuncio}
        </div>

        <header className="dd-head">
          <div className="dd-titulo">
            <img className="dd-flag" src="logos/fo-bandera.png" alt="Fred. Olsen Express" />
            <div>
              <h1>
                Demo Day <span>· FredOnBoard en directo</span>
              </h1>
              <div className="dd-meta">
                <span className={`dd-conn ${conexion}`} role="status">
                  <i aria-hidden />
                  {CONEXION_LABEL[conexion]}
                </span>
                <span className="dd-count" aria-label={`${nPedidos} pedidos`}>
                  <b>{nPedidos}</b> {nPedidos === 1 ? 'pedido' : 'pedidos'}
                </span>
                <FullscreenButton />
              </div>
            </div>
          </div>
          <div className="dd-qr">
            <div className="dd-qr-code">
              <QRCodeSVG value={urlVivo} size={512} fgColor="#0b3478" marginSize={0} style={{ width: '100%', height: '100%' }} title="Código QR para pedir desde el móvil" />
            </div>
            <div className="dd-qr-txt">
              <b>Escanea y pide</b>
              <span>Desde tu móvil, con solo un alias</span>
            </div>
          </div>
        </header>

        {!hayVivo() && (
          <div className="dd-aviso" role="note">
            Modo local: los pedidos en directo no están disponibles
          </div>
        )}
        {hayVivo() && conexion === 'sin-conexion' && (
          <div className="dd-aviso warn" role="note">
            Sin conexión con Supabase: reintentando… los pedidos aparecerán al recuperarla
          </div>
        )}

        <LayoutGroup>
          <main className="dd-cols">
            {COLUMNAS.map((c) => (
              <section key={c.id} className={`dd-col ${c.id}`} aria-label={c.l}>
                <h2>
                  {c.l} <em>{porColumna[c.id].length}</em>
                </h2>
                <div className="dd-list">
                  <AnimatePresence initial={false}>
                    {porColumna[c.id].map((f) => (
                      <Tarjeta key={f.numero} f={f} productos={productos} fresh={fresh.has(f.numero)} now={now} />
                    ))}
                  </AnimatePresence>
                </div>
              </section>
            ))}
            {nPedidos === 0 && (
              <div className="dd-vacio">
                <b>Esperando el primer pedido…</b>
                <span>escanea el QR</span>
              </div>
            )}
          </main>
        </LayoutGroup>

        {cancelados.length > 0 && (
          <div className="dd-cancelados" aria-label="Cancelados">
            <span className="h">Cancelados</span>
            {cancelados.map((f) => (
              <span key={f.numero} className="c">
                #{f.numero} {f.alias}
              </span>
            ))}
          </div>
        )}

        <Controles silencio={silencio} toggleSilencio={toggleSilencio} />
      </div>
    </MotionConfig>
  )
}

function Tarjeta({ f, productos, fresh, now }: { f: FilaPedido; productos: Producto[]; fresh: boolean; now: number }) {
  const toast = useToast()
  const [enviando, setEnviando] = useState(false)
  const [confOcultar, setConfOcultar] = useState(false)
  useEffect(() => {
    if (!confOcultar) return
    const t = window.setTimeout(() => setConfOcultar(false), 3000)
    return () => window.clearTimeout(t)
  }, [confOcultar])

  const p = f.payload ?? ({} as FilaPedido['payload'])
  const lineas = Array.isArray(p.lineas) ? p.lineas : []
  const sig = SIGUIENTE[f.estado]
  const caf = p.cafeteria && CAF_CORTO[p.cafeteria]

  const avanzar = async () => {
    if (!sig || enviando) return
    setEnviando(true)
    const r = await setEstado(f.numero, sig.estado)
    setEnviando(false)
    if (!r.ok) toast({ titulo: `No se pudo mover el pedido #${f.numero}`, texto: r.error })
  }
  const pulsarOcultar = async () => {
    if (!confOcultar) return setConfOcultar(true)
    setConfOcultar(false)
    const r = await ocultar(f.numero)
    if (!r.ok) toast({ titulo: `No se pudo ocultar el pedido #${f.numero}`, texto: r.error })
  }

  return (
    <motion.article
      layout
      layoutId={`dd-${f.numero}`}
      className={`dd-card${fresh ? ' fresh' : ''}`}
      initial={{ opacity: 0, y: -14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
    >
      <div className="dd-card-top">
        <span className="n">#{f.numero}</span>
        <span className="alias">{f.alias}</span>
        <span className="live">en directo</span>
      </div>
      <ul className="dd-lineas">
        {lineas.map((l, i) => (
          <li key={`${l.pid}-${i}`}>
            <b>{l.qty}×</b> {productos.find((x) => x.id === l.pid)?.nombre ?? l.pid}
          </li>
        ))}
      </ul>
      <div className="dd-card-foot">
        <span className="tot">{typeof p.total === 'number' ? eur(p.total) : '—'}</span>
        {caf && <span className="caf">{caf}</span>}
        <span className="t">{haceCuanto(now - msDe(f.creado_en))}</span>
      </div>
      <div className="dd-card-acc">
        {sig && (
          <button className="dd-go" onClick={avanzar} disabled={enviando}>
            {sig.l} →
          </button>
        )}
        <button className={`dd-hide${confOcultar ? ' conf' : ''}`} onClick={pulsarOcultar} aria-label={confOcultar ? `Confirmar ocultar pedido ${f.numero}` : `Ocultar pedido ${f.numero}`}>
          {confOcultar ? '¿Ocultar?' : 'ocultar'}
        </button>
      </div>
    </motion.article>
  )
}

function Controles({ silencio, toggleSilencio }: { silencio: boolean; toggleSilencio: () => void }) {
  const bot = useProtoState().ajustes.bot
  const [open, setOpen] = useState(false)
  const [pin, setPin] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [res, setRes] = useState<{ ok: boolean; mensaje: string } | null>(null)

  const vaciar = async (e: FormEvent) => {
    e.preventDefault()
    if (!pin.trim() || enviando) return
    setEnviando(true)
    const r = await reiniciarDemo(pin.trim())
    setEnviando(false)
    setRes(r)
    setPin('')
  }

  return (
    <div className="dd-ctl">
      <AnimatePresence>
        {open && (
          <motion.div
            className="dd-ctl-panel"
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18 }}
          >
            <h4>Controles</h4>
            <label className="fob-switch">
              <span>Otros pasajeros pidiendo (bot)</span>
              <input type="checkbox" checked={bot} onChange={(e) => setAjustes({ bot: e.target.checked })} />
            </label>
            <label className="fob-switch">
              <span>Pitido al entrar un pedido</span>
              <input type="checkbox" checked={!silencio} onChange={toggleSilencio} />
            </label>
            <h4>Vaciar demo</h4>
            {hayVivo() ? (
              <form className="dd-pin" onSubmit={vaciar}>
                <input
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="PIN"
                  aria-label="PIN para vaciar la demo"
                  value={pin}
                  onChange={(e) => (setPin(e.target.value), setRes(null))}
                />
                <button type="submit" disabled={!pin.trim() || enviando}>
                  {enviando ? 'Vaciando…' : 'Vaciar'}
                </button>
              </form>
            ) : (
              <p className="dd-ctl-nota">No disponible en modo local.</p>
            )}
            {res && (
              <p className={`dd-ctl-res ${res.ok ? 'ok' : 'ko'}`} role="status">
                {res.mensaje}
              </p>
            )}
            <p className="dd-ctl-nota">Borra todos los pedidos en vivo y los alias.</p>
          </motion.div>
        )}
      </AnimatePresence>
      <button className="dd-ctl-toggle" onClick={() => setOpen((o) => !o)} aria-label="Controles de la demo" aria-expanded={open}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
          <circle cx="16" cy="6" r="2" />
          <circle cx="10" cy="12" r="2" />
          <circle cx="18" cy="18" r="2" />
        </svg>
      </button>
    </div>
  )
}
