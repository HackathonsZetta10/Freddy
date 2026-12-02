import { forwardRef, KeyboardEvent as KeyboardEventReact, MouseEvent as MouseEventReact, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { avanzarPedido, CafeteriaId, EstadoPedido, eur, horaDe, Pedido, producto, ProtoState } from '../store'
import { ESTADO_LABEL, Ico, mmss } from './util'

type Col = { k: 'recibido' | 'preparando' | 'listo'; titulo: string; btn: string; objetivoMin: number | null; vacio: string }
export const COLS: Col[] = [
  { k: 'recibido', titulo: 'Recibido', btn: 'Empezar', objetivoMin: 3, vacio: 'Sin pedidos nuevos' },
  { k: 'preparando', titulo: 'Preparando', btn: 'Listo', objetivoMin: 5, vacio: 'Nada en preparación' },
  { k: 'listo', titulo: 'Listo', btn: 'Entregar', objetivoMin: 3, vacio: 'Nada esperando recogida' },
]

// a igual franja, los pedidos Clase Oro van primero (los atiende la cafetería Oro; no suman carga a Proa/Popa)
const ordenar = (a: Pedido, b: Pedido) => a.franja - b.franja || Number(b.clase === 'oro') - Number(a.clase === 'oro') || (a.t.creado ?? 0) - (b.t.creado ?? 0)

function nivel(p: Pedido, now: number, objetivoMin: number | null): 'ok' | 'amber' | 'red' {
  if (objetivoMin == null) return 'ok'
  const base = p.estado === 'listo' ? p.t.listo ?? p.t.creado ?? now : p.t.creado ?? now
  const min = (now - base) / 60000
  if (min > objetivoMin + 2) return 'red'
  if (min > objetivoMin) return 'amber'
  return 'ok'
}

/** Marca «en directo»: pedido real de la demo en vivo (hecho desde un móvil con el QR). */
export function EnDirecto() {
  return (
    <span className="br-live" title="Pedido real hecho ahora desde un móvil (demo en vivo)">
      <i aria-hidden />
      En directo
    </span>
  )
}

/** Etiquetas de un pedido (las mismas en la tarjeta y en la vista en grande). */
function Etiquetas({ p }: { p: Pedido }) {
  return (
    <>
      {p.vivo && <EnDirecto />}
      {p.clase === 'oro' && <span className="br-oro">Clase Oro</span>}
      {p.servicio === 'mesa' && (
        <span className="br-mesa" title="Se sirve en la mesa del salón Oro">
          Servicio en mesa{p.mesaRef ? ` · ${p.mesaRef}` : ''}
        </span>
      )}
      {p.menuOro && <span className="br-menu-oro">Menú Oro incluido ×{p.menuOro.uds}</span>}
      {p.ventajas?.length ? (
        <span className="br-va" title={p.ventajas.map((v) => v.nombre).join(' · ')}>
          Ventaja pre-pedido
        </span>
      ) : null}
      {p.prepedido && <span className="fob-pill">Pre-pedido</span>}
      {p.sinPlastico && (
        <span className="br-eco" title="Sin cubiertos ni bolsa">
          <Ico n="leaf" size={13} />
          Sin cubiertos
        </span>
      )}
      {p.tarifaJoven && (
        <span className="br-joven" title="Billete Tarifa Joven (ventaja propuesta)">
          Tarifa Joven{p.descuentoJoven ? ` −${p.descuentoJoven.toFixed(2).replace('.', ',')} €` : ''}
        </span>
      )}
      {p.bono && (
        <span className="br-bono" title={`${p.bono.nombre} · ${p.bono.codigo}`}>
          <Ico n="voucher" size={13} />
          Bono <b>{p.bono.codigo}</b>
          {p.total === 0 ? ' · pagado con bono' : ` · cobrar ${p.total.toFixed(2).replace('.', ',')} €`}
        </span>
      )}
    </>
  )
}

/** ¿El clic o la tecla vienen de un control interior (botón, enlace…)? Entonces no se abre la vista en grande. */
const desdeControl = (el: EventTarget | null, card: HTMLElement) => {
  const c = (el as HTMLElement | null)?.closest?.('button, a, input, select, textarea, [role="button"]')
  return !!c && c !== card && card.contains(c)
}

const Tarjeta = forwardRef<HTMLElement, { s: ProtoState; p: Pedido; col: Col; now: number; fresh: boolean; onAbrir: (p: Pedido) => void }>(function Tarjeta({ s, p, col, now, fresh, onAbrir }, ref) {
  const base = p.estado === 'listo' ? p.t.listo ?? p.t.creado ?? now : p.t.creado ?? now
  const lvl = nivel(p, now, col.objetivoMin)
  const minFranja = p.franja * s.ajustes.franjaMin
  const urgente = p.estado !== 'listo' && minFranja <= s.viaje.minuto + s.ajustes.franjaMin
  const alClic = (e: MouseEventReact<HTMLElement>) => {
    if (!desdeControl(e.target, e.currentTarget)) onAbrir(p)
  }
  const alTecla = (e: KeyboardEventReact<HTMLElement>) => {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
    e.preventDefault()
    onAbrir(p)
  }
  return (
    <motion.article
      ref={ref}
      layout
      layoutId={`br-ped-${p.clientKey}`}
      className={`br-card ${p.bot ? '' : 'real'} ${fresh ? 'fresh' : ''} ${p.clase === 'oro' ? 'oro' : ''} ${p.vivo ? 'vivo' : ''}`}
      initial={fresh ? { opacity: 0, x: -56, scale: 0.97 } : false}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ type: 'spring', stiffness: 420, damping: 38, mass: 0.9 }}
      tabIndex={0}
      aria-haspopup="dialog"
      onClick={alClic}
      onKeyDown={alTecla}
      aria-label={`Pedido ${p.id}${p.vivo ? ' en directo' : ''}${p.clase === 'oro' ? ' Clase Oro' : ''}, ${p.nombre}, localizador ${p.ticket}${p.servicio === 'mesa' ? ', servicio en mesa' : ''}. Pulsa para verlo en grande`}
    >
      <div className="br-card-top">
        <span className="br-num">#{p.id}</span>
        <div className="br-who">
          <b>{p.nombre}</b>
          <span>Localizador {p.ticket}</span>
        </div>
        <span className={`br-timer ${lvl}`} title={p.estado === 'listo' ? 'Esperando recogida' : 'Desde que se recibió'}>
          <Ico n="clock" size={14} />
          {mmss(now - base)}
        </span>
      </div>
      <ul className="br-lines">
        {p.lineas.map((l) => (
          <li key={l.pid}>
            <b>{l.qty}×</b> {producto(s, l.pid).nombre}
            {producto(s, l.pid).cat === 'Tienda' && <em className="br-shop-tag">Tienda</em>}
          </li>
        ))}
      </ul>
      <div className="br-card-meta">
        <span className={`br-franja ${urgente ? 'urgente' : ''}`}>
          <Ico n="clock" size={13} />
          Recogida {horaDe(s, minFranja)}
        </span>
        <Etiquetas p={p} />
        {!p.bot && (
          <span className="br-real-tag">
            <Ico n="user" size={12} />
            {p.canal === 'barra' ? 'En barra' : 'Del móvil'}
          </span>
        )}
      </div>
      <button className={`fob-btn br-adv ${p.estado === 'listo' ? 'navy' : 'primary'}`} onClick={() => avanzarPedido(p.id, p.estado, p.clientKey)} aria-label={`${col.btn} pedido ${p.id}`}>
        {col.btn}
        <Ico n="arrow" size={18} />
      </button>
    </motion.article>
  )
})

const ENFOCABLES = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

/**
 * Vista en grande de un pedido (para proyectar): número, nombre, líneas grandes, recogida, cafetería, etiquetas, total y el botón de acción.
 * Se cierra con Esc, con la X o tocando fuera; el foco queda dentro mientras está abierta y vuelve a la tarjeta al cerrar.
 */
function PedidoGrande({ s, p, now, onClose }: { s: ProtoState; p: Pedido; now: number; onClose: () => void }) {
  const caja = useRef<HTMLDivElement>(null)
  const cerrarBtn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null
    cerrarBtn.current?.focus()
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
        return
      }
      if (e.key !== 'Tab' || !caja.current) return
      const els = [...caja.current.querySelectorAll<HTMLElement>(ENFOCABLES)]
      if (!els.length) return
      const primero = els[0]
      const ultimo = els[els.length - 1]
      if (e.shiftKey && (document.activeElement === primero || !caja.current.contains(document.activeElement))) {
        e.preventDefault()
        ultimo.focus()
      } else if (!e.shiftKey && (document.activeElement === ultimo || !caja.current.contains(document.activeElement))) {
        e.preventDefault()
        primero.focus()
      }
    }
    document.addEventListener('keydown', alTecla, true)
    return () => {
      document.removeEventListener('keydown', alTecla, true)
      if (previo && document.contains(previo)) previo.focus()
    }
  }, [onClose])

  const col = COLS.find((c) => c.k === p.estado)
  const minFranja = p.franja * s.ajustes.franjaMin
  const base = p.estado === 'listo' ? p.t.listo ?? p.t.creado ?? now : p.t.creado ?? now
  const lvl = col ? nivel(p, now, col.objetivoMin) : 'ok'
  const tituloId = `br-big-t-${p.clientKey}`
  const accion = () => {
    if (!col) return
    avanzarPedido(p.id, p.estado, p.clientKey)
    if (p.estado === 'listo') onClose() // entregado: sale del tablero
  }

  return (
    <motion.div
      className="br-modal-bg br-big-bg"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <motion.div
        ref={caja}
        className={`br-big ${p.vivo ? 'vivo' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      >
        <header className="br-big-h">
          <span className="br-big-num" id={tituloId}>
            <span className="br-sr">Pedido </span>#{p.id}
          </span>
          <div className="br-big-who">
            <b>{p.nombre}</b>
            <span>
              {ESTADO_LABEL[p.estado]} · Localizador {p.ticket}
            </span>
          </div>
          <span className={`br-timer ${lvl}`} title={p.estado === 'listo' ? 'Esperando recogida' : 'Desde que se recibió'}>
            <Ico n="clock" size={18} />
            {mmss(now - base)}
          </span>
          <button ref={cerrarBtn} className="br-big-x" onClick={onClose} aria-label="Cerrar vista en grande">
            <Ico n="x" size={26} />
          </button>
        </header>
        <div className="br-big-body">
          <ul className="br-big-lines">
            {p.lineas.map((l) => (
              <li key={l.pid}>
                <b>{l.qty}×</b> {producto(s, l.pid).nombre}
                {producto(s, l.pid).cat === 'Tienda' && <em className="br-shop-tag">Tienda</em>}
              </li>
            ))}
          </ul>
          <dl className="br-big-info">
            <div>
              <dt>Recogida</dt>
              <dd>{horaDe(s, minFranja)}</dd>
            </div>
            <div>
              <dt>Cafetería</dt>
              <dd>{s.cafeterias[p.cafeteria].nombre}</dd>
            </div>
            <div>
              <dt>Origen</dt>
              <dd>{p.bot ? 'Pasajero simulado' : p.canal === 'barra' ? 'En barra' : 'Del móvil'}</dd>
            </div>
          </dl>
          <div className="br-big-tags">
            <Etiquetas p={p} />
          </div>
        </div>
        <footer className="br-big-f">
          <div className="br-big-total">
            <span>Total</span>
            <b>{eur(p.total)}</b>
          </div>
          {col && (
            <button className={`fob-btn br-adv ${p.estado === 'listo' ? 'navy' : 'primary'}`} onClick={accion} aria-label={`${col.btn} pedido ${p.id}`}>
              {col.btn}
              <Ico n="arrow" size={22} />
            </button>
          )}
        </footer>
      </motion.div>
    </motion.div>
  )
}

export default function Tablero({ s, caf, pedidos, now, fresh }: { s: ProtoState; caf: CafeteriaId; pedidos: Pedido[]; now: number; fresh: Set<string> }) {
  const [colMovil, setColMovil] = useState<Col['k']>('recibido')
  const [verEntregados, setVerEntregados] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const porEstado = useMemo(() => {
    const m: Record<string, Pedido[]> = { recibido: [], preparando: [], listo: [] }
    pedidos.forEach((p) => m[p.estado]?.push(p))
    Object.values(m).forEach((l) => l.sort(ordenar))
    return m
  }, [pedidos])
  const entregados = useMemo(
    () =>
      pedidos
        .filter((p) => p.estado === ('entregado' as EstadoPedido))
        .sort((a, b) => (b.t.entregado ?? 0) - (a.t.entregado ?? 0))
        .slice(0, 12),
    [pedidos],
  )
  // la vista en grande sigue al pedido en vivo; si desaparece del tablero (cancelado, oculto, otra cafetería), se cierra
  const abierto = sel ? pedidos.find((p) => p.clientKey === sel) : undefined
  useEffect(() => {
    if (sel && !abierto) setSel(null)
  }, [sel, abierto])
  const abrir = useCallback((p: Pedido) => setSel(p.clientKey), [])
  const cerrar = useCallback(() => setSel(null), [])

  return (
    <div className="br-tablero" key={caf}>
      <div className="br-colswitch" role="tablist" aria-label="Columna visible">
        {COLS.map((c) => (
          <button key={c.k} role="tab" aria-selected={colMovil === c.k} className={colMovil === c.k ? 'on' : ''} onClick={() => setColMovil(c.k)}>
            {c.titulo}
            <i>{porEstado[c.k].length}</i>
          </button>
        ))}
      </div>
      <div className="br-board">
        {COLS.map((c) => (
          <section key={c.k} className={`br-col k-${c.k} ${colMovil === c.k ? 'act' : ''}`} aria-label={c.titulo}>
            <header className="br-col-h">
              <h2>{c.titulo}</h2>
              <span className="br-count">{porEstado[c.k].length}</span>
              {c.objetivoMin && <small>objetivo {c.objetivoMin} min</small>}
            </header>
            <div className="br-col-list">
              <AnimatePresence initial={false} mode="popLayout">
                {porEstado[c.k].map((p) => (
                  <Tarjeta key={p.clientKey} s={s} p={p} col={c} now={now} fresh={fresh.has(p.clientKey)} onAbrir={abrir} />
                ))}
              </AnimatePresence>
              {!porEstado[c.k].length && <div className="br-empty">{c.vacio}</div>}
            </div>
          </section>
        ))}
      </div>
      <section className="br-entregados">
        <button className="br-entregados-h" aria-expanded={verEntregados} onClick={() => setVerEntregados((v) => !v)}>
          <span>
            Entregados recientes <i>{entregados.length}</i>
          </span>
          <motion.span animate={{ rotate: verEntregados ? 180 : 0 }} style={{ display: 'inline-flex' }}>
            <Ico n="chevron" size={18} />
          </motion.span>
        </button>
        <AnimatePresence initial={false}>
          {verEntregados && (
            <motion.div className="br-entregados-list" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }}>
              <div className="br-entregados-in">
                {entregados.length === 0 && <span className="fob-muted">Todavía no se ha entregado ningún pedido.</span>}
                {entregados.map((p) => (
                  <span key={p.clientKey} className="br-done">
                    <b>#{p.id}</b> {p.nombre} · {p.ticket}
                    {p.vivo && <EnDirecto />}
                  </span>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
      {/* en un portal a la raíz de la barra: así ningún transform de las transiciones de pestaña desplaza el overlay fijo */}
      {createPortal(<AnimatePresence>{abierto && <PedidoGrande key={abierto.clientKey} s={s} p={abierto} now={now} onClose={cerrar} />}</AnimatePresence>, document.querySelector('.br-root') ?? document.body)}
    </div>
  )
}
