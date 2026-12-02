// Guion de la presentación FredOnBoard (Demo Day, 22-12-2026): diapositivas con sus datos y notas del orador.
// Reglas: una idea por diapositiva; todas las cifras salen de src/data/*.ts, de las páginas de la web o del prototipo (src/proto).
// El pie de cada diapositiva solo lleva el enlace «Más en …» a la web. Las cifras futuras se rotulan como objetivo o ejemplo.
// Las diapositivas de marketing viven en ./marketing (DIAPOS_MARKETING) y se insertan tras la pregunta de marketing.
import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import AnuncioMovil from './AnuncioMovil'
import { DIAPOS_MARKETING } from './marketing'
import Icon from '../components/Icon'
import { FerrySvg } from '../components/journey/Ferry'
import { totales, franjas, derivados, eur, num, pct } from '../data/bajamar'
import { benchmarkA, benchmarkB } from '../data/benchmarks'
import { PILOTO_DEFECTO } from '../data/costes'
import { FO_OFICIAL } from '../data/canarias'
import { PIEZAS_CAMPANA } from '../data/campana'
import { EQUIPO, type Miembro } from '../data/equipo'
import { CABECERA_SEMANA, FASES, HITOS, MESES, MESES_PILOTO, diaLunes, faseDe, fechaCompleta, fechaCorta, fechaLarga, hitoDe, inicio, rango } from './calendarioPiloto'

export type Tema = 'oscura' | 'clara'
export type Contexto = { paso: number; activa: boolean }
export type Diapositiva = {
  id: string
  /** Título corto para la vista del orador */
  titulo: string
  tema: Tema
  /** Clics de revelado dentro de la diapositiva (0 = ninguno) */
  pasos: number
  /** Tiempo acumulado objetivo, «m:ss–m:ss» */
  tiempo: string
  notas: string[]
  contenido: (c: Contexto) => ReactNode
  /** Oculta el pie de ruta (Santa Cruz → Agaete); p. ej., en el puente a negro antes del anuncio */
  sinPie?: boolean
}

/* ------------------------------------------------------------------ cifras (todas del repo) */
const pesoManana = franjas[0].facturacion / totales.facturacion
const nNavieras = benchmarkA.empresas.length // 17
const nReferentes = benchmarkB.empresas.length // 39
const nPiezas = PIEZAS_CAMPANA.length // 17
const urlVivo = () => window.location.href.split('#')[0] + '#/app/vivo'
const diaDecision = HITOS.find((h) => h.id === 'decision')!.fecha
/** «Viernes 19 de febrero» (sin año) */
const diaDecisionTexto = (() => {
  const t = fechaCompleta(diaDecision).replace(/ de \d{4}$/, '')
  return t.charAt(0).toUpperCase() + t.slice(1)
})()
/** Objetivo del piloto (Piloto.tsx, H3): venta por pasajero +10 % sobre la línea base */
const OBJETIVO_PILOTO = 0.1
const gastoObjetivo = totales.consumoPorPasajero * (1 + OBJETIVO_PILOTO)
/** Valores por defecto del prototipo (estadoInicial() en src/proto/store.ts) */
const PROTO = { franjaMin: 5, cierreAntesLlegada: 20, umbralStock: 2, topePorFranja: 8 }
/** Flota de pasaje (FO_OFICIAL.flota: «8 alta velocidad, 1 ferry convencional, 2 miniferris y 3 de carga») */
const nAltaVelocidad = parseInt(FO_OFICIAL.flota, 10) // 8
const nFerryYMini = 1 + 2

/* ------------------------------------------------------------------ piezas */
const EASE = [0.22, 1, 0.36, 1] as const
const C = { navy: '#0b3478', yellow: '#ffcc00', naranja: '#c2410c', blanco: '#fff', cafe: '#7a4b2a' }

/** Bloque que aparece en un clic (paso). Ocupa su sitio aunque esté oculto, para que nada salte. */
export function Revela({ ver, children, className, retardo = 0 }: { ver: boolean; children: ReactNode; className?: string; retardo?: number }) {
  return (
    <motion.div
      className={className}
      initial={false}
      animate={ver ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }}
      transition={{ duration: 0.5, ease: EASE, delay: ver ? retardo : 0 }}
      aria-hidden={!ver}
      style={{ pointerEvents: ver ? undefined : 'none' }}
    >
      {children}
    </motion.div>
  )
}

/** Entrada escalonada al llegar a la diapositiva (sin clic). */
export function Entra({ i = 0, children, className }: { i?: number; children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.25 + i * 0.12 }}>
      {children}
    </motion.div>
  )
}

export const Rotulo = ({ children }: { children: ReactNode }) => <div className="pr-rotulo">{children}</div>

/** Enlace a la página de la web donde se amplía (se abre en otra pestaña para no perder la presentación). */
export const Mas = ({ to, children }: { to: string; children: ReactNode }) => (
  <a href={`#${to}`} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
)

/** Pie de la diapositiva: solo «Más en …». */
export const Pie = ({ children }: { children: ReactNode }) => <p className="pr-fuente">Más en {children}</p>

function Logos({ claro }: { claro?: boolean }) {
  return (
    <div className="pr-logos">
      <img className="tc" src={claro ? 'logos/talento-canario.png' : 'logos/talento-canario-blanco.png'} alt="Talento Canario" />
      <span className="caja">
        <img src="logos/fred-olsen-express.png" alt="Fred. Olsen Express" />
      </span>
    </div>
  )
}

export type Franja = 'amarilla' | 'navy' | 'naranja'
export function Tarjeta({
  franja = 'amarilla',
  sub,
  titulo,
  dato,
  children,
  className,
}: {
  franja?: Franja
  sub?: string
  titulo?: ReactNode
  dato?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <div className={`pr-tarjeta${franja === 'navy' ? ' f-navy' : franja === 'naranja' ? ' f-naranja' : ''}${className ? ` ${className}` : ''}`}>
      {sub && <div className="sub">{sub}</div>}
      {dato && <div className="dato">{dato}</div>}
      {titulo && <h3>{titulo}</h3>}
      {children}
    </div>
  )
}

/** Plantilla de perfil: la pregunta del perfil y, en un clic, la respuesta. */
export function Perfil({
  perfil,
  pregunta,
  paso,
  children,
  pie,
  pastilla = 'Con FredOnBoard',
}: {
  perfil: string
  pregunta: string
  paso: number
  children: ReactNode
  pie: ReactNode
  pastilla?: string | null
}) {
  return (
    <div className="pr-slide">
      <Rotulo>Para {perfil}</Rotulo>
      <div className="pr-pregunta">
        <div className="et">Tu pregunta</div>
        <q>{pregunta}</q>
      </div>
      <Revela ver={paso >= 1} className="pr-respuesta">
        {pastilla && <span className="pr-pastilla">{pastilla}</span>}
        {children}
      </Revela>
      <Pie>{pie}</Pie>
    </div>
  )
}

/** Diapositiva con solo la pregunta de un perfil, grande (abre un bloque de diapositivas). */
export function SoloPregunta({ perfil, pregunta, children, pie }: { perfil: string; pregunta: string; children?: ReactNode; pie: ReactNode }) {
  return (
    <div className="pr-slide pr-solo-pregunta">
      <Rotulo>Para {perfil}</Rotulo>
      <div className="centro">
        <div className="et">Tu pregunta</div>
        <q>{pregunta}</q>
        {children}
      </div>
      <Pie>{pie}</Pie>
    </div>
  )
}

/* ------------------------------------------------------------------ stickers de los perfiles (giro) */
const corazon = (x: number, y: number, s: number) =>
  `M${x} ${y + s * 0.9} C${x - s * 1.4} ${y + s * 0.1} ${x - s * 0.9} ${y - s * 0.9} ${x} ${y - s * 0.3} C${x + s * 0.9} ${y - s * 0.9} ${x + s * 1.4} ${y + s * 0.1} ${x} ${y + s * 0.9}Z`
const estrella = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`
  }).join(' ')

type StickerId = 'timon' | 'personas' | 'cafe' | 'megafono' | 'lupa'
const DIBUJO: Record<StickerId, ReactNode> = {
  // Director de líneas: timón
  timon: (
    <>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4
        return (
          <g key={i}>
            <line x1={50 + 9 * Math.cos(a)} y1={50 + 9 * Math.sin(a)} x2={50 + 40 * Math.cos(a)} y2={50 + 40 * Math.sin(a)} stroke={C.navy} strokeWidth={5} strokeLinecap="round" />
            <circle cx={50 + 42 * Math.cos(a)} cy={50 + 42 * Math.sin(a)} r={5.5} fill={C.navy} />
          </g>
        )
      })}
      <circle cx={50} cy={50} r={29} fill="none" stroke={C.navy} strokeWidth={7} />
      <circle cx={50} cy={50} r={10} fill={C.yellow} stroke={C.navy} strokeWidth={4} />
    </>
  ),
  // Personas: grupo con corazón
  personas: (
    <>
      <path d={corazon(50, 16, 9)} fill={C.naranja} />
      <circle cx={25} cy={50} r={8} fill={C.navy} />
      <path d="M11 84 a14 14 0 0 1 28 0Z" fill={C.navy} />
      <circle cx={75} cy={50} r={8} fill={C.navy} />
      <path d="M61 84 a14 14 0 0 1 28 0Z" fill={C.navy} />
      <circle cx={50} cy={43} r={10} fill={C.yellow} stroke={C.navy} strokeWidth={4} />
      <path d="M31 84 a19 19 0 0 1 38 0Z" fill={C.yellow} stroke={C.navy} strokeWidth={4} strokeLinejoin="round" />
    </>
  ),
  // Servicios a bordo: taza humeante sobre bandeja
  cafe: (
    <>
      <path d="M38 34 c-5 -5 4 -8 0 -14 M50 32 c-5 -5 4 -8 0 -14 M62 34 c-5 -5 4 -8 0 -14" stroke={C.naranja} strokeWidth={4} fill="none" strokeLinecap="round" />
      <ellipse cx={50} cy={80} rx={40} ry={7} fill={C.navy} />
      <path d="M70 48 a10 10 0 0 1 0 18" stroke={C.navy} strokeWidth={6} fill="none" />
      <path d="M28 42 h44 v12 a22 22 0 0 1 -44 0Z" fill={C.blanco} stroke={C.navy} strokeWidth={4} strokeLinejoin="round" />
      <ellipse cx={50} cy={42} rx={20} ry={4} fill={C.cafe} />
    </>
  ),
  // Marketing: megáfono con corazones
  megafono: (
    <>
      <path d="M26 58 l5 18 h9 l-4 -18Z" fill={C.navy} />
      <path d="M14 40 h16 l32 -18 v52 l-32 -18 h-16Z" fill={C.yellow} stroke={C.navy} strokeWidth={4} strokeLinejoin="round" />
      <path d={corazon(80, 30, 8)} fill={C.naranja} />
      <path d={corazon(86, 56, 6)} fill={C.naranja} />
      <path d={corazon(76, 76, 5)} fill={C.naranja} />
    </>
  ),
  // Selección: lupa sobre persona, con estrella
  lupa: (
    <>
      <polygon points={estrella(80, 18, 12)} fill={C.yellow} stroke={C.navy} strokeWidth={3} strokeLinejoin="round" />
      <line x1={62} y1={62} x2={84} y2={84} stroke={C.navy} strokeWidth={11} strokeLinecap="round" />
      <circle cx={42} cy={44} r={27} fill={C.blanco} stroke={C.navy} strokeWidth={7} />
      <circle cx={42} cy={38} r={8} fill={C.navy} />
      <path d="M29 59 a13 11 0 0 1 26 0Z" fill={C.navy} />
    </>
  ),
}

function Sticker({ id, fondo, rot, ver, i }: { id: StickerId; fondo: string; rot: number; ver: boolean; i: number }) {
  return (
    <motion.div
      className="pr-sticker"
      style={{ background: fondo }}
      initial={false}
      animate={ver ? { scale: 1, rotate: rot, opacity: 1 } : { scale: 0.4, rotate: rot - 25, opacity: 0 }}
      transition={ver ? { type: 'spring', stiffness: 260, damping: 15, delay: 0.3 + i * 0.1 } : { duration: 0.2 }}
      aria-hidden
    >
      <svg viewBox="0 0 100 100">{DIBUJO[id]}</svg>
    </motion.div>
  )
}

const PERFILES: { nombre: string; franja: Franja; sticker: StickerId; fondo: string; rot: number }[] = [
  { nombre: 'Director de líneas', franja: 'amarilla', sticker: 'timon', fondo: '#fff4c2', rot: -7 },
  { nombre: 'Directora de personas', franja: 'navy', sticker: 'personas', fondo: '#dfe7f4', rot: 6 },
  { nombre: 'Servicios a bordo', franja: 'naranja', sticker: 'cafe', fondo: '#f1ebdc', rot: -4 },
  { nombre: 'Marketing', franja: 'amarilla', sticker: 'megafono', fondo: '#ffe3d1', rot: 8 },
  { nombre: 'Equipo de selección', franja: 'navy', sticker: 'lupa', fondo: '#fff4c2', rot: -8 },
]

/* ------------------------------------------------------------------ visuales */

/** Diapositiva del piloto: calendario (meses que cubre, de lunes a domingo), con leyenda de fases e hitos. Fechas en calendarioPiloto.ts. */
function CalendarioPiloto() {
  return (
    <Entra i={0} className="pr-cal">
      {MESES_PILOTO.map((m) => (
        <div className="pr-cal-mes" key={`${m.anio}-${m.mes}`}>
          <h3>
            {MESES[m.mes]} <span>{m.anio}</span>
          </h3>
          <div className="pr-cal-rejilla">
            {CABECERA_SEMANA.map((d, i) => (
              <div key={d} className={`cab${i >= 5 ? ' fin' : ''}`}>
                {d}
              </div>
            ))}
            {m.semanas.flat().map((f, i) => {
              if (!f) return <div key={`v${i}`} className="dia vacio" />
              const fase = faseDe(f)
              const hito = hitoDe(f)
              const cls = ['dia', fase ? `f-${fase.id}` : 'fuera', diaLunes(f) >= 5 ? 'fin' : '', hito ? 'hito' : ''].filter(Boolean).join(' ')
              return (
                <div key={f.getTime()} className={cls} title={hito ? `${fechaCorta(f)} · ${hito.largo}` : undefined}>
                  <span className="n">{f.getUTCDate()}</span>
                  {hito && <span className="et">{hito.corto}</span>}
                </div>
              )
            })}
          </div>
        </div>
      ))}
      <div className="pr-cal-ley">
        <div className="tit">Fases</div>
        {FASES.map((f) => (
          <div className="fase" key={f.id}>
            <i className={`f-${f.id}`} />
            <span>
              <b>{f.nombre}</b> {rango(f.desde, f.hasta)}
            </span>
          </div>
        ))}
        <div className="tit hitos">Hitos</div>
        {HITOS.map((h) => (
          <div className="hito" key={h.id}>
            <i />
            <span>
              <b>{fechaCorta(h.fecha)}</b> {h.largo}
            </span>
          </div>
        ))}
        <div className="nota">Fines de semana atenuados: el barco opera todos los días.</div>
      </div>
    </Entra>
  )
}

/** Director de líneas · ticket: barra de hoy frente al objetivo del piloto (gasto por pasajero). */
function BarrasObjetivo({ paso }: { paso: number }) {
  const ancho = (v: number) => `${(v / gastoObjetivo) * 100}%`
  return (
    <div className="pr-barras">
      <div className="fila">
        <span className="et">Hoy</span>
        <div className="pista">
          <motion.div className="barra hoy" initial={{ width: '0%' }} animate={{ width: ancho(totales.consumoPorPasajero) }} transition={{ duration: 0.9, ease: EASE, delay: 0.3 }} />
        </div>
        <b className="v">{eur(totales.consumoPorPasajero, 2)}</b>
      </div>
      <div className="fila" style={{ opacity: paso >= 1 ? 1 : 0, transition: 'opacity .4s' }}>
        <span className="et">
          <span className="pr-etiqueta objetivo">Objetivo del piloto</span>
        </span>
        <div className="pista">
          <motion.div className="barra obj" initial={false} animate={{ width: paso >= 1 ? ancho(gastoObjetivo) : '0%' }} transition={{ duration: 0.9, ease: EASE }} />
        </div>
        <b className="v">
          {eur(gastoObjetivo, 2)} <small>+{num(OBJETIVO_PILOTO * 100)} %</small>
        </b>
      </div>
    </div>
  )
}

/** Director de líneas · embarque: línea de tiempo de la travesía (minutos). */
function LineaTravesia({ paso }: { paso: number }) {
  const D = totales.duracionMin // 80
  const ANTES = 30
  const x = (m: number) => 60 + ((m + ANTES) / (D + ANTES)) * 1560
  const cierre = D - PROTO.cierreAntesLlegada // 60
  const nFranjas = cierre / PROTO.franjaMin // 12
  const fw = x(PROTO.franjaMin) - x(0)
  const ver = (n: number) => ({ opacity: paso >= n ? 1 : 0, transition: 'opacity .5s' })
  return (
    <svg className="pr-travesia" viewBox="0 0 1680 330" role="img" aria-label="Línea de tiempo de la travesía: pedido antes de embarcar, franjas a bordo y cierre 20 minutos antes de atracar">
      <line x1={x(-ANTES)} y1={190} x2={x(D)} y2={190} stroke="#cfd6e4" strokeWidth={6} strokeLinecap="round" />
      {/* Pedido antes de embarcar */}
      <g style={ver(1)}>
        <rect x={x(-ANTES)} y={168} width={x(0) - x(-ANTES) - 8} height={44} rx={10} fill="#fff4c2" stroke={C.yellow} strokeWidth={3} />
        <text x={(x(-ANTES) + x(0)) / 2} y={140} textAnchor="middle" className="t1">
          Pedido antes de embarcar
        </text>
      </g>
      {/* Franjas a bordo */}
      <g style={ver(1)}>
        {Array.from({ length: nFranjas }, (_, i) => (
          <rect key={i} x={x(i * PROTO.franjaMin) + 3} y={168} width={fw - 6} height={44} rx={6} fill={i % 2 ? '#5576ad' : C.navy} />
        ))}
        <text x={(x(0) + x(cierre)) / 2} y={140} textAnchor="middle" className="t1">
          Franjas de {PROTO.franjaMin} min a bordo
        </text>
        <text x={(x(0) + x(cierre)) / 2} y={262} textAnchor="middle" className="t2">
          Recogida en barra con QR, sin cola
        </text>
      </g>
      {/* Cierre anticipado */}
      <g style={ver(2)}>
        <rect x={x(cierre) + 4} y={168} width={x(D) - x(cierre) - 4} height={44} rx={6} fill="#fde3d3" stroke={C.naranja} strokeWidth={3} strokeDasharray="8 6" />
        <line x1={x(cierre)} y1={156} x2={x(cierre)} y2={226} stroke={C.naranja} strokeWidth={5} />
        <text x={x(D)} y={84} textAnchor="end" className="t1 nar">
          Cierre de pedidos
        </text>
        <text x={x(D)} y={140} textAnchor="end" className="t3 nar">
          {PROTO.cierreAntesLlegada} min antes de atracar
        </text>
        <text x={x(D)} y={310} textAnchor="end" className="t3">
          Nada pendiente al desembarcar
        </text>
      </g>
      {/* Zarpa y atraca (siempre visibles) */}
      <line x1={x(0)} y1={160} x2={x(0)} y2={220} stroke={C.navy} strokeWidth={5} />
      <circle cx={x(D)} cy={190} r={13} fill={C.navy} />
      <text x={x(0)} y={310} textAnchor="middle" className="t3">
        Zarpa · minuto 0
      </text>
      <text x={x(D)} y={262} textAnchor="end" className="t2">
        Atraca · minuto {D}
      </text>
    </svg>
  )
}

/** Director de líneas · escala: oleadas de buques (Implementacion.tsx, Fase 3; flota de FO_OFICIAL). */
const OLEADAS = [
  { et: '1 · Piloto', n: '1', barcos: 1, titulo: 'Bajamar Express', texto: '6 semanas, franja de mañana' },
  { et: '2 · Misma ruta', n: '+1', barcos: 1, titulo: 'Bañaderos Express', texto: 'Su gemelo: pasa de control a servicio' },
  { et: '3 · Alta velocidad', n: `+${nAltaVelocidad - 2}`, barcos: nAltaVelocidad - 2, titulo: 'Resto de alta velocidad', texto: 'Con la plantilla del piloto' },
  { et: '4 · Ferry y miniferris', n: `+${nFerryYMini}`, barcos: nFerryYMini, titulo: 'Ferry y miniferris', texto: 'Con su propio modo de servicio' },
]

/** Servicios a bordo · todo parametrizable: stock compartido de 10 bocadillos, umbral (prototipo) y cupo de la app (configurable). */
function StockParametros({ paso }: { paso: number }) {
  const [cupo, setCupo] = useState(50)
  const STOCK = 10
  const tipoCelda = (i: number) => {
    if (paso === 0) return 'libre'
    if (paso === 1) return i < 5 ? 'caja' : 'app'
    // Con umbral: la app deja de vender cuando quedan PROTO.umbralStock (2)
    return i < 5 ? 'caja' : i < STOCK - PROTO.umbralStock ? 'app' : 'umbral'
  }
  return (
    <div className="pr-stock">
      <div className="barra">
        {Array.from({ length: STOCK }, (_, i) => (
          <div key={i} className={`celda ${tipoCelda(i)}`}>
            <Icon name="food" size={54} />
          </div>
        ))}
        <motion.div className="cupo" initial={false} animate={{ left: `${cupo}%`, opacity: paso >= 3 ? 1 : 0 }} transition={{ duration: 0.3, ease: EASE }} aria-hidden />
      </div>
      <div className="leyenda">
        <span style={{ opacity: paso === 0 ? 1 : 0.35 }}>
          <i className="libre" /> 10 bocadillos esta mañana
        </span>
        <span style={{ opacity: paso >= 1 ? 1 : 0 }}>
          <i className="caja" /> Caja de Ágora
        </span>
        <span style={{ opacity: paso >= 1 ? 1 : 0 }}>
          <i className="app" /> App
        </span>
        <span style={{ opacity: paso >= 2 ? 1 : 0 }}>
          <i className="umbral" /> Reserva para la barra
        </span>
      </div>
      <div className="deslizador" style={{ opacity: paso >= 3 ? 1 : 0, pointerEvents: paso >= 3 ? undefined : 'none' }}>
        <label htmlFor="pr-cupo">Cupo de la app</label>
        <input
          id="pr-cupo"
          type="range"
          min={10}
          max={100}
          step={10}
          value={cupo}
          tabIndex={paso >= 3 ? 0 : -1}
          onChange={(e) => setCupo(Number(e.target.value))}
          // Suelta el foco para que las flechas del teclado sigan pasando diapositivas
          onPointerUp={(e) => e.currentTarget.blur()}
        />
        <b>{cupo} %</b>
      </div>
      <div className="reglas">
        <Revela ver={paso >= 1} className="regla">
          <span className="chip navy">Un solo stock</span>
          <p>
            5 por la caja + 5 por la app = 10. <b>FredOnBoard deja de ofrecerlos.</b>
          </p>
          <span className="pr-etiqueta">Integración con Ágora</span>
        </Revela>
        <Revela ver={paso >= 2} className="regla">
          <span className="chip naranja">Umbral de seguridad</span>
          <p>
            La app deja de vender cuando quedan <b>{PROTO.umbralStock}</b>: no hace falta llegar a 0.
          </p>
          <span className="pr-etiqueta proto">En el prototipo</span>
        </Revela>
        <Revela ver={paso >= 3} className="regla">
          <span className="chip amarilla">Cupo de la app</span>
          <p>
            Solo el <b>{cupo} %</b> del stock se ofrece por la app, para no pisar la barra.
          </p>
          <span className="pr-etiqueta">Configurable</span>
        </Revela>
      </div>
    </div>
  )
}

/** Equipo: foto en círculo (public/equipo/<github>.jpg) o, si no carga, las iniciales sobre fondo de marca. */
function Foto({ m }: { m: Miembro }) {
  const [fallo, setFallo] = useState(!m.github)
  const iniciales = m.nombre
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
  return (
    <div className="pr-foto">
      {fallo ? <span className="ini">{iniciales}</span> : <img src={`equipo/${m.github}.jpg`} alt={m.nombre} onError={() => setFallo(true)} />}
    </div>
  )
}

/** Reloj de 24 h (anillo con 24 marcas). */
function Reloj24() {
  return (
    <svg className="pr-reloj" viewBox="0 0 200 200" aria-hidden>
      <circle cx={100} cy={100} r={88} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth={12} />
      <motion.circle
        cx={100}
        cy={100}
        r={88}
        fill="none"
        stroke={C.yellow}
        strokeWidth={12}
        strokeLinecap="round"
        transform="rotate(-90 100 100)"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.6, ease: EASE, delay: 0.3 }}
      />
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i * Math.PI) / 12
        const r1 = i % 6 ? 70 : 64
        return (
          <line
            key={i}
            x1={100 + r1 * Math.sin(a)}
            y1={100 - r1 * Math.cos(a)}
            x2={100 + 76 * Math.sin(a)}
            y2={100 - 76 * Math.cos(a)}
            stroke="rgba(255,255,255,.45)"
            strokeWidth={i % 6 ? 2 : 4}
            strokeLinecap="round"
          />
        )
      })}
    </svg>
  )
}

const IcoVideo = () => (
  <svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M10 9.5v5l4.5-2.5z" fill="currentColor" />
  </svg>
)
const IcoPantalla = () => (
  <svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3" y="4" width="18" height="12" rx="1.5" />
    <path d="M12 16v4M8 20h8M7 12l3-3 2 2 4-4" />
  </svg>
)

/* ------------------------------------------------------------------ guion */
export const DIAPOSITIVAS: Diapositiva[] = [
  /* Gancho */
  {
    id: 'gancho',
    titulo: 'Gancho',
    tema: 'oscura',
    pasos: 1,
    tiempo: '0:00–0:35',
    notas: [
      'GANCHO. Empezad en silencio. Tres segundos con la pregunta en pantalla, mirando a la sala. No la leáis todavía.',
      '«¿Cuántos de vosotros habéis hecho cola en la cafetería del Bajamar?» (clic) «Levantad la mano. Sin miedo.»',
      'Si alguien la levanta: «¿Y cuánto tardasteis? … Guardad ese recuerdo: dentro de un cuarto de hora vais a pedir sin levantaros de esta silla.»',
      'Si nadie la levanta: «Nadie. Normal: la mayoría de los pasajeros ni lo intenta. Ahora veremos cuántos.»',
      'Pasad a la siguiente sin decir nada más: funde a negro.',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide pr-gancho">
        <Logos />
        <Rotulo>FredOnBoard · Equipo Shiro · Zetta10</Rotulo>
        <h1 className="pr-h1">
          ¿Cuántos de vosotros habéis hecho cola en la cafetería <em>del Bajamar?</em>
        </h1>
        <Revela ver={paso >= 1}>
          <p className="mano">Levantad la mano. Sin miedo.</p>
        </Revela>
      </div>
    ),
  },

  /* Puente a negro: de la pregunta al anuncio */
  {
    id: 'puente',
    titulo: 'Puente: otra mañana',
    tema: 'oscura',
    pasos: 1,
    tiempo: '0:35–0:50',
    sinPie: true,
    notas: [
      'PUENTE. Apagad la luz si se puede; si no, bajad la voz. Mirad la pantalla, no a la sala.',
      'Despacio: «Ahora imaginad otra mañana.» (clic) «Mismo barco. Mismo café. Sin cola.»',
      'Dos segundos de silencio y pasad: arranca el anuncio.',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide pr-puente">
        <motion.p className="a" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6, duration: 1 }}>
          Ahora imaginad otra mañana.
        </motion.p>
        <Revela ver={paso >= 1}>
          <p className="b">
            Mismo barco. Mismo café. <em>Sin cola.</em>
          </p>
        </Revela>
      </div>
    ),
  },

  /* Anuncio en el móvil */
  {
    id: 'anuncio',
    titulo: 'Anuncio en el móvil',
    tema: 'oscura',
    pasos: 0,
    tiempo: '0:50–1:45',
    notas: [
      'ANUNCIO. Dejad que corra (unos 50 segundos). No habléis encima hasta el zoom out final. La barra espaciadora lo pausa y lo reanuda (y, cuando ha terminado, vuelve a avanzar); → o clic avanzan siempre.',
      'Cuando termine, encended la luz y una sola frase: «Esto es lo que vería Carmen en su móvil, de Santa Cruz a Agaete. Durante el próximo cuarto de hora, todos vosotros sois Carmen.»',
      'Si el anuncio no arranca, retroceded (←) y volved a avanzar (→): se reproduce cada vez que la diapositiva se hace visible.',
    ],
    contenido: ({ activa }) => (
      <div className="pr-slide sin-margen">
        <div className="pr-anuncio">
          <AnuncioMovil activo={activa} />
        </div>
      </div>
    ),
  },

  /* Os presentamos FredOnBoard */
  {
    id: 'presentamos',
    titulo: 'Os presentamos FredOnBoard',
    tema: 'clara',
    pasos: 0,
    tiempo: '1:45–2:30',
    notas: [
      'PRESENTACIÓN. Una frase, despacio: «FredOnBoard es el compañero de viaje digital de Fred. Olsen Express.»',
      'Señalad la línea del reto y leedla despacio: «Vosotros lo dijisteis así: comprar más, esperar menos, sin añadir personal.» Pausa. «Ese es el criterio con el que queremos que nos juzguéis hoy.»',
      'Señalad las tarjetas de izquierda a derecha: «Tres perfiles, un mismo pedido. El pasajero pide desde el asiento y recoge sin cola. La barra lo recibe ordenado por franja. Y el manager ve el barco en vivo.»',
      'Remate: «Comprar más, esperar menos, sin añadir personal. Esa frase la vais a oír varias veces hoy, y al final os pediremos que la comprobéis vosotros.»',
      'Si os preguntan de dónde sale el reto: del resumen que publicó la prensa el 31 de octubre (PortalCruceros).',
    ],
    contenido: () => (
      <div className="pr-slide">
        <Logos claro />
        <Rotulo>Os presentamos</Rotulo>
        <h2 className="pr-h2" style={{ maxWidth: 1150 }}>
          FredOnBoard: <em>el compañero de viaje digital</em>
        </h2>
        <div className="pr-reto">
          <span className="pr-pastilla navy">El reto</span>
          <q>Comprar más, esperar menos, sin añadir personal</q>
        </div>
        <div className="pr-tarjetas pr-roles">
          {(
            [
              ['phone', 'Pasajero', 'Pide desde el asiento y recoge sin cola', 'amarilla'],
              ['food', 'Barra', 'Recibe los pedidos ordenados por franja', 'navy'],
              ['trend', 'Manager', 'Ve el barco en vivo y decide con datos', 'naranja'],
            ] as const
          ).map(([ico, t, frase, f], i) => (
            <Entra i={i} key={t}>
              <Tarjeta franja={f} className="pr-rol">
                <span className={`ico f-${f}`}>
                  <Icon name={ico} size={92} />
                </span>
                <h3>{t}</h3>
                <p>{frase}</p>
              </Tarjeta>
            </Entra>
          ))}
        </div>
        <Pie>
          <Mas to="/prototipo">Producto › Prototipo</Mas>
        </Pie>
      </div>
    ),
  },

  /* Contexto: el problema */
  {
    id: 'problema',
    titulo: 'El problema',
    tema: 'oscura',
    pasos: 3,
    tiempo: '2:30–3:30',
    notas: [
      'CONTEXTO. «Primero, el barco tal como es hoy. Son datos oficiales del reto, de enero a abril.»',
      `(clic) «${eur(totales.facturacion)} en cuatro meses en la cafetería del Bajamar.» (clic) «Y el ${pct(pesoManana)} de eso se concentra en la mañana, justo cuando el barco suelta amarras.»`,
      `(clic) «Pero lo que más nos llamó la atención es esto: con ${eur(totales.consumoPorPasajero, 2)} por pasajero y un ticket medio de ${eur(totales.ticketMedio, 2)}, solo compra algo ≈ ${pct(derivados.tasaCompra)} de los pasajeros.» Si preguntan: es un cálculo propio, gasto por pasajero ÷ ticket medio.`,
      'Remate, mirando a la sala: «El problema no es que la gente no tenga hambre. Es que tres de cada cuatro pasajeros se bajan en Agaete sin haber comprado nada. Cada uno de ellos era una venta que ya estaba a bordo.»',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>El punto de partida · Bajamar Express · ene–abr 2026</Rotulo>
        <h2 className="pr-h2">
          {totales.duracionMin} minutos, {num(totales.capacidadPax)} plazas y {totales.cafeterias} cafeterías. <em>¿Y las ventas?</em>
        </h2>
        <div className="pr-cifras">
          <Revela ver={paso >= 1} className="pr-cifra">
            <div className="v">
              {num(totales.facturacion / 1000)}
              <small> k€</small>
            </div>
            <div className="l">
              de facturación en cuatro meses, en {num(totales.tickets)} tickets ({eur(totales.ticketMedio, 2)} de ticket medio).
            </div>
          </Revela>
          <Revela ver={paso >= 2} className="pr-cifra">
            <div className="v">
              {num(pesoManana * 100)}
              <small> %</small>
            </div>
            <div className="l">
              se factura por la mañana ({franjas[0].horas}): {eur(franjas[0].facturacion)}. Es el pico.
            </div>
          </Revela>
          <Revela ver={paso >= 3} className="pr-cifra">
            <div className="v">
              ≈ {num(derivados.tasaCompra * 100)}
              <small> %</small>
            </div>
            <div className="l">de los pasajeros compra algo. Unos 3 de cada 4 no compran nada.</div>
          </Revela>
        </div>
        <Pie>
          <Mas to="/datos">Evidencia › Datos Bajamar</Mas>
        </Pie>
      </div>
    ),
  },

  /* Lo que aprendimos del benchmark */
  {
    id: 'benchmark',
    titulo: 'Lo que aprendimos del benchmark',
    tema: 'clara',
    pasos: 3,
    tiempo: '3:30–4:40',
    notas: [
      `BENCHMARK. «Antes de diseñar nada, miramos fuera: ${nNavieras} navieras y ${nReferentes} referentes de Click & Collect. Tres cosas que aprendimos.»`,
      `Interacción pactada: «¿Cuántas de esas ${nNavieras} navieras creéis que dejan pedir comida a bordo con el móvil?» Esperad dos o tres respuestas. (clic) «Ninguna verificada. Cero. Seríais los primeros.» Si preguntan: lo más cercano es el pre-pedido en la app de Molslinjen, en una sola ruta danesa.`,
      '(clic) «Y a otros ya les funciona. Iberia Express con Immfly: +42 % de ticket medio al pedir desde el asiento. La preventa de LEVEL, +25 % de ingresos a bordo. Un estadio, el de los Tampa Bay Rays, +44 % de gasto por asistente.» Decidlo claro: «Son datos de los proveedores, sin auditar. Por eso os proponemos un piloto que lo mida de verdad.»',
      `(clic) «Y se sabe cómo hacerlo: ${nReferentes} referentes de trenes, aviones, cruceros, estadios y restauración repiten tres claves: el pedido conectado a la caja, franjas de recogida y cierre anticipado. OUIGO, por ejemplo, cierra los pedidos 20 minutos antes de llegar. Y Starbucks aprendió por las malas que el pedido móvil sin límites crea colas para todos.»`,
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Lo que aprendimos del benchmark</Rotulo>
        <h2 className="pr-h2" style={{ fontSize: 64 }}>
          Tres cosas que aprendimos <em>mirando fuera</em>
        </h2>
        <div className="pr-ideas">
          <Revela ver={paso >= 1}>
            <div className="pr-tarjeta pr-idea">
              <div className="sub">1</div>
              <h3>Seríais los primeros</h3>
              <div className="cifra">
                0<small> de {nNavieras}</small>
              </div>
              <p className="l">navieras analizadas tienen pedido móvil a bordo verificado.</p>
              <div className="pr-puntos" aria-hidden>
                {Array.from({ length: nNavieras }, (_, i) => (
                  <i key={i} />
                ))}
              </div>
            </div>
          </Revela>
          <Revela ver={paso >= 2}>
            <div className="pr-tarjeta f-navy pr-idea">
              <div className="sub">2</div>
              <h3>A otros ya les funciona</h3>
              <div className="cifra">
                +42<small> %</small>
              </div>
              <p className="l">de ticket medio en Iberia Express al pedir desde el asiento.</p>
              <ul className="mas-datos">
                <li>
                  <b>+25 %</b> ingresos a bordo con preventa · LEVEL
                </li>
                <li>
                  <b>+44 %</b> gasto por asistente · estadio de Tampa Bay
                </li>
              </ul>
              <p className="nota">Datos de los proveedores</p>
            </div>
          </Revela>
          <Revela ver={paso >= 3}>
            <div className="pr-tarjeta f-naranja pr-idea">
              <div className="sub">3</div>
              <h3>Se sabe cómo hacerlo</h3>
              <div className="cifra">{nReferentes}</div>
              <p className="l">referentes de Click &amp; Collect: trenes, aviones, cruceros, estadios…</p>
              <div className="claves">
                <span>Pedido conectado a la caja</span>
                <span>Franjas de recogida</span>
                <span>Cierre anticipado</span>
              </div>
            </div>
          </Revela>
        </div>
        <Pie>
          <Mas to="/benchmark">Evidencia › Benchmark</Mas> y <Mas to="/retos">Del benchmark a la solución</Mas>
        </Pie>
      </div>
    ),
  },

  /* Giro a la cuarta pared */
  {
    id: 'giro',
    titulo: 'Giro: os hablamos a vosotros',
    tema: 'oscura',
    pasos: 1,
    tiempo: '4:40–5:20',
    notas: [
      'GIRO. Bajad el ritmo. «Hoy no os vamos a hablar de pasajeros.» Pausa de dos segundos. «Os vamos a hablar de vosotros.»',
      '(clic) Nombrad cada perfil mirando a esa persona o a ese grupo, uno a uno: «Director de líneas… directora de personas… servicios a bordo… marketing… y equipo de selección.»',
      'Leed en voz alta la línea pequeña, sin prisa, mirando a la sala: «Os lo decimos claro: esto es lo que imaginamos que os preguntaréis. Lo hemos sacado de lo que publicáis, pero no os conocemos. Si no acertamos, corregidnos.» Decirlo rompe la cuarta pared: deja de ser un pitch y pasa a ser una conversación.',
      '«Vamos a contestarlas una a una, con datos. Y si vuestra pregunta es otra, nos la hacéis en el Demo Day.»',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide pr-giro">
        <Rotulo>Un cambio de planes</Rotulo>
        <h1 className="pr-h1">
          Hoy no os vamos a hablar de pasajeros. <em>Os vamos a hablar de vosotros.</em>
        </h1>
        <Revela ver={paso >= 1}>
          <div className="pr-tarjetas pr-perfiles">
            {PERFILES.map((p, i) => (
              <Tarjeta key={p.nombre} franja={p.franja} titulo={p.nombre}>
                <Sticker id={p.sticker} fondo={p.fondo} rot={p.rot} ver={paso >= 1} i={i} />
              </Tarjeta>
            ))}
          </div>
          <p className="pr-honesta">Lo que imaginamos que os preguntaréis. Si no acertamos, corregidnos.</p>
        </Revela>
      </div>
    ),
  },

  /* Director de líneas: la pregunta */
  {
    id: 'lineas',
    titulo: 'Director de líneas: la pregunta',
    tema: 'clara',
    pasos: 0,
    tiempo: '5:20–5:45',
    notas: [
      'DIRECTOR DE LÍNEAS. Hablad mirándole a él. Leed la pregunta en voz alta.',
      `Interacción pactada: «Hoy el ticket medio del Bajamar es de ${eur(totales.ticketMedio, 2)} y el gasto por pasajero, ${eur(totales.consumoPorPasajero, 2)}. ¿Cuánto tendría que subir para que os interesara? No respondáis todavía: os contestamos en tres partes. El ticket, el embarque y la flota.»`,
    ],
    contenido: () => (
      <SoloPregunta
        perfil="el director de líneas"
        pregunta={`¿Cuánto sube el ticket medio en ${totales.duracionMin} minutos y qué le pasa al embarque?`}
        pie={<Mas to="/simulador">Evidencia › Simulador</Mas>}
      >
        <div className="pr-indice">
          <span>1 · El ticket medio</span>
          <span>2 · El embarque</span>
          <span>3 · La flota</span>
        </div>
      </SoloPregunta>
    ),
  },

  /* Director de líneas: el ticket */
  {
    id: 'lineas-ticket',
    titulo: 'Líneas · el ticket medio',
    tema: 'clara',
    pasos: 2,
    tiempo: '5:45–6:40',
    notas: [
      `EL TICKET. «Hoy: ${eur(totales.ticketMedio, 2)} de ticket medio y ${eur(totales.consumoPorPasajero, 2)} de gasto por pasajero, con las ventas reales de enero a abril.»`,
      `(clic) «El objetivo del piloto es un +10 % de venta por pasajero: de ${eur(totales.consumoPorPasajero, 2)} a ${eur(gastoObjetivo, 2)}, sin bajar el ticket medio. Es un objetivo, no una promesa: el piloto lo mide contra el Bañaderos, que hace de control.»`,
      '(clic) «¿En qué nos basamos? En palancas que ya están en el prototipo: el pre-pedido antes de embarcar, los combos, como bollería más bebida caliente, y la sugerencia al pedir: si llevas café, te ofrece el combo. Y en lo que publica el sector: Iberia Express, +42 % de ticket medio al pedir desde el asiento, dato del proveedor.»',
      `Si preguntan por la inversión: está en la web, partida a partida: ${eur(PILOTO_DEFECTO.implantacion)} una vez y unos ${eur(PILOTO_DEFECTO.plataforma)} al mes; la licencia de Ágora, pendiente de presupuesto. El simulador de la web recalcula todo con las ventas reales.`,
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Para el director de líneas · 1 de 3 · El ticket medio</Rotulo>
        <h2 className="pr-h2" style={{ fontSize: 64 }}>
          Objetivo del piloto: <em>+{num(OBJETIVO_PILOTO * 100)} % de venta por pasajero</em>
        </h2>
        <p className="pr-hoy">
          Hoy: <b>{eur(totales.ticketMedio, 2)}</b> de ticket medio y <b>{eur(totales.consumoPorPasajero, 2)}</b> de gasto por pasajero.
        </p>
        <BarrasObjetivo paso={paso} />
        <p className="pr-barras-nota" style={{ opacity: paso >= 1 ? 1 : 0 }}>
          Gasto por pasajero, sin bajar el ticket medio. Se mide contra el Bañaderos Express.
        </p>
        <Revela ver={paso >= 2} className="pr-palancas">
          {(
            [
              ['clock', 'Pre-pedido', 'antes de embarcar'],
              ['food', 'Combos', 'bollería + bebida caliente'],
              ['trend', 'Sugerencia al pedir', 'café → combo'],
            ] as const
          ).map(([ico, t, s]) => (
            <div className="palanca" key={t}>
              <span className="ico">
                <Icon name={ico} size={52} />
              </span>
              <b>{t}</b>
              <span>{s}</span>
              <span className="pr-etiqueta proto">En el prototipo</span>
            </div>
          ))}
          <div className="palanca prueba">
            <span className="n">+42 %</span>
            <b>Iberia Express</b>
            <span>de ticket medio al pedir desde el asiento (dato del proveedor)</span>
          </div>
        </Revela>
        <Pie>
          <Mas to="/piloto">Negocio › Piloto (PoC)</Mas> y <Mas to="/simulador">Evidencia › Simulador</Mas>
        </Pie>
      </div>
    ),
  },

  /* Director de líneas: el embarque */
  {
    id: 'lineas-embarque',
    titulo: 'Líneas · 0 cambios en el embarque',
    tema: 'clara',
    pasos: 2,
    tiempo: '6:40–7:20',
    notas: [
      '«¿Y el embarque? No se toca.» Señalad la línea: zarpa a la izquierda, atraca a la derecha.',
      `(clic) «Se puede pedir antes de embarcar, desde casa o la terminal, y a bordo, por franjas de ${PROTO.franjaMin} minutos. Se recoge en barra con un QR, sin cola.»`,
      `(clic) «Y los pedidos se cierran ${PROTO.cierreAntesLlegada} minutos antes de atracar. Nada queda pendiente al desembarcar: la rotación del barco no cambia.» Así está configurado en el prototipo.`,
      'Remate (solo de palabra): «Desde mayo tenéis competencia en Tenerife–Gran Canaria. Esto es un diferencial de experiencia que hoy no tiene nadie en la ruta.»',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Para el director de líneas · 2 de 3 · El embarque</Rotulo>
        <h2 className="pr-h2">
          <em>0 cambios</em> en el embarque
        </h2>
        <LineaTravesia paso={paso} />
        <Revela ver={paso >= 2} className="pr-lema">
          La rotación del barco no cambia.
        </Revela>
        <Pie>
          <Mas to="/journey">Producto › User journey</Mas>
        </Pie>
      </div>
    ),
  },

  /* Director de líneas: la flota */
  {
    id: 'lineas-oleadas',
    titulo: 'Líneas · por oleadas',
    tema: 'oscura',
    pasos: 3,
    tiempo: '7:20–8:00',
    notas: [
      '«¿Y si funciona? No se lanza en toda la flota de golpe: va por oleadas, buque a buque.»',
      '«Primero, el piloto en el Bajamar.» (clic) «Después, su gemelo, el Bañaderos, que durante el piloto hace de control.»',
      `(clic) «Luego, el resto de la alta velocidad: ${nAltaVelocidad} buques rápidos en total, con la misma plantilla del piloto.» (clic) «Y al final, el ferry y los miniferris, que necesitan su propio modo de servicio.»`,
      '«El plan de implementación de la web da a esta fase de 6 a 12 meses. Y vuestra flota movió 4 millones de pasajeros en 2025.»',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Para el director de líneas · 3 de 3 · La flota</Rotulo>
        <h2 className="pr-h2">
          Por oleadas, <em>buque a buque</em>
        </h2>
        <div className="pr-oleadas">
          {OLEADAS.map((o, i) => (
            <Revela key={o.et} ver={paso >= i} className={`ola${i === 0 ? ' primera' : ''}`}>
              <div className="et">{o.et}</div>
              <div className="barcos">
                {Array.from({ length: o.barcos }, (_, j) => (
                  <FerrySvg key={j} />
                ))}
              </div>
              <div className="n">{o.n}</div>
              <h3>{o.titulo}</h3>
              <p>{o.texto}</p>
            </Revela>
          ))}
        </div>
        <Pie>
          <Mas to="/implementacion?s=hoja-de-ruta">Negocio › Plan de implementación › Hoja de ruta</Mas>
        </Pie>
      </div>
    ),
  },

  /* Directora de personas */
  {
    id: 'personas',
    titulo: 'Para la directora de personas',
    tema: 'oscura',
    pasos: 1,
    tiempo: '8:00–9:10',
    notas: [
      'DIRECTORA DE PERSONAS. Cambiad de orador si lo tenéis pactado; mirad a la directora.',
      'Interacción pactada: «Si mañana le dijerais a la tripulación del Bajamar "llega una app", ¿qué cara pondrían?» Dejad que conteste o que sonría. «Exacto. Por eso empezamos por ellos.»',
      '(clic) «Lo primero: no cambia ninguna función. El camarero sigue preparando y atendiendo como hoy. Lo único que cambia es por dónde entra el pedido: por la tablet de barra en lugar de por el mostrador, ya ordenado por franjas.»',
      '«Y no es algo nuevo para ellos. Quien trabaja en restauración ya conoce el Click & Collect: la comida a domicilio, las cadenas de café… La curva de aprendizaje es corta.»',
      '«Y la barra manda: si hay pico, pausa los pedidos de la app con un toque. Y si se acaba algo, lo marca como agotado igual de rápido. Las dos cosas ya funcionan en el prototipo.»',
      'Remate, mirando a la directora: «Cualquier cambio de funciones lo hablaríamos con la representación de los trabajadores desde el primer día, como marca vuestro convenio.» Queremos que la tripulación lo vea como un apoyo, no como un control.',
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="la directora de personas"
        pregunta="¿Qué cambia en el día a día de la tripulación y cuánta formación necesita?"
        paso={paso}
        pie={<Mas to="/comunicacion?s=tripulacion">Lanzamiento › Plan de comunicación › Comunicación interna y formación</Mas>}
      >
        <div className="pr-tarjetas" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <Tarjeta titulo="Mismas funciones" dato="Otro canal">
            <p>El camarero sigue preparando y atendiendo. Solo cambia por dónde entra el pedido: la tablet de barra, no el mostrador.</p>
          </Tarjeta>
          <Tarjeta franja="navy" titulo="Ya lo conocen" dato="Curva corta">
            <p>El Click &amp; Collect no es nuevo: la comida a domicilio y las cadenas de café ya lo usan.</p>
          </Tarjeta>
          <Tarjeta franja="naranja" titulo="La barra manda" dato="1 toque">
            <p>para pausar los pedidos de la app si hay pico, o para marcar un agotado.</p>
          </Tarjeta>
        </div>
      </Perfil>
    ),
  },

  /* Servicios a bordo: Ágora */
  {
    id: 'servicios',
    titulo: 'Para servicios a bordo',
    tema: 'clara',
    pasos: 1,
    tiempo: '9:10–9:50',
    notas: [
      'SERVICIOS A BORDO. Mirad al equipo de servicios a bordo.',
      'Interacción pactada: «¿Quién de servicios a bordo ha cuadrado una caja después del pico de desayunos?» Esperad manos. «Pues esto no os añade una caja más que cuadrar.»',
      '(clic) «Sin sistema paralelo: Ágora sigue mandando. FredOnBoard lee de vuestra caja la carta, los precios y el stock, y escribe cada pedido como una venta más, con su método de pago.»',
      '«Por lo que habéis publicado, estáis migrando a un nuevo programa de compras y ventas. Si el día de mañana la caja es otra, cambia el conector, no el servicio ni la barra.»',
      '«¿Y quién cuadra? Nadie a mano: cada día se cruza con el cierre Z y las diferencias salen marcadas en el panel. Y si cae Starlink, el barco sigue pidiendo, porque el servidor va a bordo.»',
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="servicios a bordo"
        pregunta="¿Cómo se conecta con nuestro TPV y el stock, y quién cuadra la caja?"
        paso={paso}
        pie={<Mas to="/stack?s=agora">Producto › Stack › Cómo nos integramos con Ágora</Mas>}
      >
        <div className="pr-agora">
          <div className="caja">
            <Icon name="receipt" size={72} />
            <b>Ágora</b>
            <span>vuestra caja</span>
          </div>
          <div className="flechas">
            <div className="f">
              <span>carta, precios y stock</span>
              <svg viewBox="0 0 800 30" preserveAspectRatio="none" aria-hidden>
                <line x1={10} y1={15} x2={770} y2={15} stroke={C.navy} strokeWidth={6} strokeLinecap="round" />
                <polygon points="795,15 765,1 765,29" fill={C.navy} />
              </svg>
            </div>
            <div className="f">
              <svg viewBox="0 0 800 30" preserveAspectRatio="none" aria-hidden>
                <line x1={30} y1={15} x2={790} y2={15} stroke={C.naranja} strokeWidth={6} strokeLinecap="round" />
                <polygon points="5,15 35,1 35,29" fill={C.naranja} />
              </svg>
              <span>cada pedido, como una venta</span>
            </div>
          </div>
          <div className="caja fob">
            <Icon name="phone" size={72} />
            <b>FredOnBoard</b>
            <span>app y tablet de barra</span>
          </div>
        </div>
        <p className="pr-agora-lema">
          Entra en vuestra caja: <em>Ágora manda.</em>
        </p>
      </Perfil>
    ),
  },

  /* Servicios a bordo: todo parametrizable */
  {
    id: 'servicios-parametros',
    titulo: 'Servicios · todo parametrizable',
    tema: 'clara',
    pasos: 3,
    tiempo: '9:50–10:50',
    notas: [
      '«¿Se acaba algo? Os lo contamos con un ejemplo: esta mañana teníamos 10 bocadillos.»',
      '(clic) «Se venden 5 en la caja de Ágora y 5 por la app. Como el stock es uno solo, el de vuestra caja, en cuanto se acaban FredOnBoard deja de ofrecerlos.» Esto depende de la integración con Ágora.',
      `(clic) «Pero no hace falta llegar a cero. Hay un umbral de seguridad: la app deja de vender cuando quedan ${PROTO.umbralStock}, que se quedan para la barra.» El umbral ya está en el prototipo y se cambia desde el panel del manager.`,
      '(clic) «Y si queréis ir más allá, un cupo: solo un porcentaje del stock se ofrece por la app, para no pisar la venta en barra.» Moved el deslizador si queréis. Decidlo claro: «Este cupo es configurable: es un parámetro que fijaríamos con vosotros en la integración.»',
      `Si sobra tiempo: en el prototipo también hay un tope de ${PROTO.topePorFranja} pedidos por franja y cafetería, y la mañana es el ${pct(pesoManana)} de la facturación, justo donde empieza el piloto.`,
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Para servicios a bordo · todo parametrizable</Rotulo>
        <h2 className="pr-h2" style={{ fontSize: 64 }}>
          Un solo stock, <em>y las reglas las ponéis vosotros</em>
        </h2>
        <StockParametros paso={paso} />
        <Pie>
          <Mas to="/prototipo">Producto › Prototipo</Mas> y <Mas to="/stack?s=flujo-agora">Producto › Stack › Qué datos viajan</Mas>
        </Pie>
      </div>
    ),
  },

  /* Marketing: la pregunta (el contenido va en DIAPOS_MARKETING, ./marketing) */
  {
    id: 'marketing',
    titulo: 'Para marketing: la pregunta',
    tema: 'oscura',
    pasos: 0,
    tiempo: '10:50–11:05',
    notas: [
      'MARKETING. Mirad al perfil de marketing y leed la pregunta.',
      `Interacción pactada (si no la hacéis en las diapositivas siguientes): «¿Cuántos de vosotros sois socios de Fred. Olsen Plus? Levantad la mano.» «Fred. Olsen Plus tiene ${num(FO_OFICIAL.sociosPlus)} socios. A todos queremos llegar sin pedirles que instalen nada.»`,
      'Cuidado al hablar: On Board Club es el wifi y el entretenimiento a bordo; la fidelización es Fred. Olsen Plus. No los mezcléis.',
    ],
    contenido: () => (
      <SoloPregunta perfil="marketing" pregunta="¿Vive en nuestra app y en Fred. Olsen Plus? ¿Qué datos nos da?" pie={<Mas to="/comunicacion">Lanzamiento › Plan de comunicación</Mas>} />
    ),
  },

  /* Marketing: contenido (otro archivo). Tiempos previstos: 11:05–12:15 */
  ...DIAPOS_MARKETING,

  /* Equipo de selección: nosotros */
  {
    id: 'seleccion',
    titulo: 'Para el equipo de selección: nosotros',
    tema: 'clara',
    pasos: 1,
    tiempo: '14:05–15:05',
    notas: [
      'EQUIPO DE SELECCIÓN. Aquí no evalúan solo la solución: os evalúan a vosotros. «No os vamos a contar adjetivos. Cada uno os va a decir en una frase qué ha hecho.»',
      '(clic) Una frase por persona, cada uno al señalar su foto (rol + qué hizo en FredOnBoard + vínculo con Canarias):',
      'Esther: «Soy Esther, data & AI engineer y project manager. He coordinado el equipo y la parte de datos e IA, y soy de Tenerife.»',
      'Enrique Ghijs: «Soy Enrique, desarrollador fullstack y antropólogo. [Lo que hiciste en el proyecto: una pieza, una decisión o un problema resuelto], desde Canarias.»',
      'Enrique Gómez: «Soy Enrique, estudiante de Ingeniería Informática en La Laguna. [Lo que hiciste en el proyecto].»',
      'Raúl: «Soy Raúl, estudiante de Ingeniería Informática en La Laguna. [Lo que hiciste en el proyecto].»',
      'Preparad y ensayad esa frase antes del día: concreta, no un adjetivo. Si falta alguien, la dice quien coordina.',
    ],
    contenido: ({ paso }) => (
      <Perfil perfil="el equipo de selección" pregunta="¿Qué aportaría cada uno de vosotros a Fred. Olsen?" paso={paso} pastilla={null} pie={<Mas to="/?s=equipo">Inicio › Equipo</Mas>}>
        <div className="pr-equipo">
          {EQUIPO.map((m) => (
            <div className="persona" key={m.nombre}>
              <Foto m={m} />
              <b>{m.nombre}</b>
              <span>{m.rol}</span>
            </div>
          ))}
        </div>
      </Perfil>
    ),
  },

  /* Equipo de selección: un equipo con potencial */
  {
    id: 'potencial',
    titulo: 'Un equipo con potencial',
    tema: 'oscura',
    pasos: 1,
    tiempo: '15:05–15:40',
    notas: [
      `«Y esto es lo que hicimos juntos en 24 horas: un prototipo funcional de tres perfiles, un benchmark de ${nNavieras} navieras y ${nReferentes} referentes, un plan de implementación, un piloto y un plan de comunicación con ${nPiezas} piezas.»`,
      '(clic) «Y lo creativo también es nuestro: el vídeo del principio, la campaña y esta misma presentación.»',
      'Remate: «Talento canario que se queda en Canarias.» Si encaja con naturalidad: «Fred. Olsen ya incorporó a su plantilla a un participante de este programa. Nos encantaría ser los siguientes.»',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Un equipo con potencial</Rotulo>
        <div className="pr-24">
          <div className="reloj">
            <Reloj24 />
            <div className="txt">
              <div className="n">
                24<small> h</small>
              </div>
              <div className="l">para construirlo</div>
            </div>
          </div>
          <ul className="piezas">
            {(
              [
                ['phone', 'Prototipo funcional', 'de 3 perfiles'],
                ['search', 'Benchmark', `de ${nNavieras} navieras y ${nReferentes} referentes`],
                ['route', 'Plan de implementación', 'por fases y oleadas'],
                ['flask', 'Piloto', 'de 6 semanas con grupo de control'],
                ['megaphone', 'Plan de comunicación', `con ${nPiezas} piezas`],
              ] as const
            ).map(([ico, t, s], i) => (
              <Entra i={i} key={t}>
                <li>
                  <span className="ico">
                    <Icon name={ico} size={40} />
                  </span>
                  <span>
                    <b>{t}</b> {s}
                  </span>
                </li>
              </Entra>
            ))}
          </ul>
        </div>
        <Revela ver={paso >= 1} className="pr-creativo">
          <span className="t">Y lo creativo también es nuestro:</span>
          <span className="p">
            <IcoVideo /> el vídeo
          </span>
          <span className="p">
            <Icon name="megaphone" size={40} /> la campaña
          </span>
          <span className="p">
            <IcoPantalla /> esta presentación
          </span>
        </Revela>
        <Pie>
          <Mas to="/comunicacion">Lanzamiento › Plan de comunicación</Mas>
        </Pie>
      </div>
    ),
  },

  /* El piloto */
  {
    id: 'piloto',
    titulo: 'El piloto',
    tema: 'clara',
    pasos: 1,
    tiempo: '15:40–16:40',
    notas: [
      'PILOTO. «No os pedimos que nos creáis. Os pedimos seis semanas.»',
      `«Bajamar Express, una cafetería y la franja de mañana. Una semana 0 de preparación, dos de línea base sin servicio y cuatro con servicio. Y un grupo de control: el Bañaderos Express.» Señalad el calendario. Las fechas suponen que empezamos el ${fechaCompleta(inicio)}: son orientativas, sujetas a vuestra agenda y a la de los proveedores.`,
      '(clic) «Cuatro hitos: adopción, menos espera en barra, más ventas y la carga de la tripulación revisada.» Leed solo los titulares. «Los umbrales los fijamos juntos antes de empezar.»',
      'Si preguntan por el ~10 % de la espera: es un ejemplo prudente. En el benchmark, un proveedor de navieras habla de hasta un 70 % menos de colas y, en estadios, Oracle estima +43 % de gasto si la espera baja a la mitad; son datos comerciales. La web del piloto propone umbrales de partida (p. ej., ≥ 5 % de adopción en las semanas 5–6) para acordarlos con vosotros.',
      `Interacción pactada: «¿Qué número tendríais que ver el ${fechaLarga(diaDecision)} para decir que sí? Apuntadlo.»`,
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>El piloto · Bajamar Express · franja de mañana · control: Bañaderos Express</Rotulo>
        <h2 className="pr-h2" style={{ fontSize: 60, marginTop: 16 }}>
          6 semanas para decidir <em>con datos</em>
        </h2>
        <CalendarioPiloto />
        <Revela ver={paso >= 1}>
          <div className="pr-tarjetas pr-kpis pr-cal-kpis">
            <Tarjeta sub="Hito 1 · Adopción">
              <p>Cuántos pasajeros piden por el móvil, semana a semana.</p>
            </Tarjeta>
            <Tarjeta franja="navy" sub="Hito 2 · Menos espera en barra">
              <p>Cuánto se espera en barra. P. ej., notar ~10 % menos espera.</p>
            </Tarjeta>
            <Tarjeta franja="naranja" sub="Hito 3 · Más ventas">
              <p>Venta por pasajero frente al Bañaderos. P. ej., el +10 % del objetivo.</p>
            </Tarjeta>
            <Tarjeta sub="Hito 4 · Carga de la tripulación revisada">
              <p>Cómo lo vive la tripulación: encuesta semanal y horas.</p>
            </Tarjeta>
          </div>
          <p className="pr-juntos">Los umbrales los fijamos juntos.</p>
        </Revela>
        <Pie>
          <Mas to="/piloto">Negocio › Piloto (PoC)</Mas>
        </Pie>
      </div>
    ),
  },

  /* La decisión */
  {
    id: 'decision',
    titulo: 'La decisión',
    tema: 'oscura',
    pasos: 1,
    tiempo: '16:40–17:10',
    notas: [
      `DECISIÓN. Despacio: «${diaDecisionTexto}. Ese día decidís vosotros, con datos.»`,
      '(clic) «Tres salidas. Escalar, si se cumplen los hitos. Ajustar y repetir, una sola vez y de dos a cuatro semanas. O parar. Y se puede parar cualquier semana, sin esperar al final.»',
      'Pausa. «Y para que no tengáis que esperar a febrero para probarlo…» Pasad a la llamada a la acción.',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide pr-decide">
        <Rotulo>El piloto · semana 6</Rotulo>
        <h1 className="pr-h1">
          {diaDecisionTexto}: <em>decidís con datos.</em>
        </h1>
        <div className="pr-salidas">
          {(
            [
              ['go', '↗', 'Escalar', 'si se cumplen los hitos'],
              ['adj', '↻', 'Ajustar y repetir', 'una sola vez, 2–4 semanas'],
              ['stop', '■', 'Parar', 'si los datos no acompañan'],
            ] as const
          ).map(([c, s, t, d], i) => (
            <Revela key={c} ver={paso >= 1} retardo={i * 0.15} className={`salida ${c}`}>
              <span className="s">{s}</span>
              <b>{t}</b>
              <span>{d}</span>
            </Revela>
          ))}
        </div>
        <Pie>
          <Mas to="/piloto">Negocio › Piloto (PoC)</Mas>
        </Pie>
      </div>
    ),
  },

  /* Llamada a la acción → Demo Day */
  {
    id: 'demoday',
    titulo: 'Llamada a la acción · Demo Day',
    tema: 'oscura',
    pasos: 2,
    tiempo: '17:10–17:50',
    notas: [
      'LLAMADA A LA ACCIÓN. «Todo lo que os hemos contado ya no es una idea: está desplegado. Una versión sencilla y abierta.»',
      'Leed la promesa despacio, cerrando el hilo de «Os presentamos»: «Os lo prometimos: comprar más, esperar menos, sin añadir personal. Ahora probadlo.»',
      '(clic) Aparece el QR. «Sacad el móvil. Escanead. Elegid un alias, el que queráis, y pedid. No hay que descargar nada ni registrarse.» Dejad el QR al menos 15 segundos en silencio.',
      'Primer pedido pactado: mirad al director de líneas. «¿Nos hacéis el honor del primer pedido?» Si se presta, esperad a que confirme en su móvil. Si no, pide primero alguien del equipo con el alias «Carmen» para que la sala vea cómo funciona.',
      '(clic) «Y ahora, miradlo llegar.» Pulsad «Abrir Demo Day»: la barra y el panel del manager se proyectan en directo. Buscad el alias del primer pedido y leedlo en voz alta.',
      'Cierre: «¿Quién lo ha conseguido? Levantad el móvil.» A partir de aquí, 10 minutos de Demo Day y preguntas.',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <div className="pr-cta">
          <div>
            <Rotulo>Demo Day · ahora mismo</Rotulo>
            <h1 className="pr-h1">
              Ya no es una idea: <em>está desplegado.</em>
            </h1>
            <p className="pr-lead">
              Os lo prometimos: <b>comprar más, esperar menos, sin añadir personal.</b> Ahora probadlo: pedid y miradlo llegar a la barra y al panel.
            </p>
            <Revela ver={paso >= 2}>
              <Link className="pr-boton" to="/demoday" tabIndex={paso >= 2 ? 0 : -1}>
                Abrir Demo Day →
              </Link>
            </Revela>
          </div>
          <Revela ver={paso >= 1}>
            <div className="pr-qr">
              <span className="pr-pastilla">Pruébalo</span>
              <QRCodeSVG value={urlVivo()} size={440} fgColor="#0b3478" marginSize={0} />
              <b>Sacad el móvil. Pedid. Miradlo llegar.</b>
            </div>
          </Revela>
        </div>
      </div>
    ),
  },
]
