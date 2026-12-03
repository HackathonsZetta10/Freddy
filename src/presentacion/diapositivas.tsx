// Guion de la presentación FredOnBoard (Demo Day, 22-12-2026): diapositivas con sus datos y notas del orador.
// Reglas: una idea por diapositiva; todas las cifras salen de src/data/*.ts, de las páginas de la web o del prototipo (src/proto).
// El pie de cada diapositiva solo lleva el enlace «Más en …» a la web. Las cifras futuras se rotulan como objetivo o ejemplo.
// Las diapositivas de marketing viven en ./marketing (DIAPOS_MARKETING) y se insertan tras la pregunta de marketing.
import { useId, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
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
import { PERFILES as PERFILES_JOURNEY } from '../data/journey'
import { CABECERA_SEMANA, FASES, HITOS, MESES, MESES_PILOTO, SEMANAS_PREP, SEMANAS_SERVICIO, diaLunes, faseDe, fechaCompleta, fechaCorta, fechaLarga, hitoDe, inicio, inicioServicio, mismoDia, rango } from './calendarioPiloto'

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
  /** Oculta el pie de ruta (Santa Cruz → Agaete); p. ej., en una diapositiva a pantalla completa */
  sinPie?: boolean
}

/* ------------------------------------------------------------------ cifras (todas del repo) */
const pesoManana = franjas[0].facturacion / totales.facturacion
const nNavieras = benchmarkA.empresas.length // 17
const nReferentes = benchmarkB.empresas.length // 39
const nPiezas = PIEZAS_CAMPANA.length // 17
const urlVivo = () => window.location.href.split('#')[0] + '#/app/vivo'
const diaDecision = HITOS.find((h) => h.id === 'decision')!.fecha
const fasePrep = FASES.find((f) => f.id === 'prep')!
const faseAnalisis = FASES.find((f) => f.id === 'analisis')!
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

/* Diapositiva del piloto: recorrido en 5 pasos por el calendario. Todas las fechas salen de calendarioPiloto.ts. */
const faseServicio = FASES.find((f) => f.id === 'servicio')!
const DIA_MS = 86_400_000
const mayus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** «4 ene» (fechaCorta sin el día de la semana) */
const diaMes = (f: Date) => fechaCorta(f).split(' ').slice(1).join(' ')

type PasoPiloto = {
  /** Etiqueta y fecha de la barra de progreso */
  ruta: string
  rutaFecha: string
  /** Tramo destacado en el calendario (un solo día: desde = hasta) */
  desde: Date
  hasta: Date
  /** Día que se destaca más (se agranda) */
  clave?: Date
  fecha: string
  nombre: string
  sub?: string
}

const PASOS_PILOTO: PasoPiloto[] = [
  {
    ruta: 'Arranque',
    rutaFecha: diaMes(inicio),
    desde: fasePrep.desde,
    hasta: fasePrep.hasta,
    clave: inicio,
    fecha: mayus(fechaCorta(inicio)),
    nombre: 'Arranque',
    sub: `${fasePrep.nombre} · ${rango(fasePrep.desde, fasePrep.hasta)}`,
  },
  {
    ruta: 'Servicio',
    rutaFecha: diaMes(inicioServicio),
    desde: inicioServicio,
    hasta: inicioServicio,
    clave: inicioServicio,
    fecha: mayus(fechaCorta(inicioServicio)),
    nombre: 'Primer día con servicio',
  },
  {
    ruta: 'Medimos',
    rutaFecha: rango(faseServicio.desde, faseServicio.hasta),
    desde: faseServicio.desde,
    hasta: faseServicio.hasta,
    fecha: rango(faseServicio.desde, faseServicio.hasta),
    nombre: `${SEMANAS_SERVICIO} semanas de servicio`,
    sub: 'Lo que medimos',
  },
  {
    ruta: 'Análisis',
    rutaFecha: rango(faseAnalisis.desde, faseAnalisis.hasta),
    desde: faseAnalisis.desde,
    hasta: faseAnalisis.hasta,
    fecha: rango(faseAnalisis.desde, faseAnalisis.hasta),
    nombre: faseAnalisis.nombre,
  },
  {
    ruta: 'Decisión',
    rutaFecha: diaMes(diaDecision),
    desde: diaDecision,
    hasta: diaDecision,
    clave: diaDecision,
    fecha: mayus(fechaCorta(diaDecision)),
    nombre: 'Día de la decisión',
    sub: 'Deciden ustedes, con datos.',
  },
]

/** Barra de progreso: los 5 pasos, que se encienden con cada clic. */
function RutaPiloto({ paso }: { paso: number }) {
  return (
    <div className="pr-pil-ruta" aria-label="Recorrido del piloto">
      {PASOS_PILOTO.map((p, i) => {
        const n = i + 1
        const estado = paso === n ? 'actual' : paso > n ? 'hecho' : ''
        return (
          <div className={`seg ${estado}`} key={p.ruta}>
            <div className="pista">
              <motion.div initial={false} animate={{ scaleX: paso >= n ? 1 : 0 }} transition={{ duration: 0.5, ease: EASE }} />
            </div>
            <div className="fila">
              <span className="bola">{n}</span>
              <span className="txt">
                <b>{p.ruta}</b>
                <span>{p.rutaFecha}</span>
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Calendario del piloto (meses que cubre, de lunes a domingo). En cada paso, el tramo del paso a todo color y con halo; el resto, atenuado. */
function CalendarioPiloto({ paso }: { paso: number }) {
  const p = paso >= 1 ? PASOS_PILOTO[paso - 1] : null
  return (
    <div className="pr-cal">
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
              const fin = diaLunes(f) >= 5
              const foco = !!p && f >= p.desde && f <= p.hasta
              const clave = !!p?.clave && mismoDia(p.clave, f)
              const cls = ['dia', fase ? `f-${fase.id}` : 'fuera', hito && !p ? 'hito' : '', foco ? 'foco' : '', clave ? 'clave' : ''].filter(Boolean).join(' ')
              const base = fin ? 0.6 : 1
              const orden = foco ? (f.getTime() - p!.desde.getTime()) / DIA_MS : 0
              return (
                <motion.div
                  key={f.getTime()}
                  className={cls}
                  title={hito ? `${fechaCorta(f)} · ${hito.largo}` : undefined}
                  initial={false}
                  animate={{ opacity: !p || foco ? (foco ? Math.max(base, 0.85) : base) : 0.2, scale: clave ? (paso === PASOS_PILOTO.length ? 1.22 : 1.12) : 1 }}
                  transition={{ duration: 0.45, ease: EASE, delay: foco ? Math.min(orden * 0.015, 0.4) : 0 }}
                >
                  <span className="n">{f.getUTCDate()}</span>
                  {hito && <span className="et">{hito.corto}</span>}
                </motion.div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

/** Panel de explicación del paso (a la derecha del calendario). */
function PanelPiloto({ paso }: { paso: number }) {
  const total = PASOS_PILOTO.length
  const p = paso >= 1 ? PASOS_PILOTO[paso - 1] : null
  const cuerpo = (() => {
    if (!p)
      return (
        <>
          <div className="paso">El recorrido · {total} pasos</div>
          <h3 style={{ marginTop: 12 }}>
            Del {fechaLarga(inicio)} al {fechaLarga(diaDecision)}
          </h3>
          <div className="fases">
            {FASES.map((f) => (
              <div className="fase" key={f.id}>
                <i className={`f-${f.id}`} />
                <span>
                  <b>{f.nombre}</b>
                  <span>
                    <b className="r">{rango(f.desde, f.hasta)}</b> · {f.detalle}
                  </span>
                </span>
              </div>
            ))}
          </div>
          <p className="nota">Fechas orientativas. Fines de semana más claros: el barco opera a diario.</p>
        </>
      )
    const cab = (
      <>
        <div className="paso">
          <i>{paso}</i> Paso {paso} de {total}
        </div>
        <div className="fecha">{p.fecha}</div>
        <h3>{p.nombre}</h3>
        {p.sub && <div className="sub">{p.sub}</div>}
      </>
    )
    switch (paso) {
      case 1:
        return (
          <>
            {cab}
            <ul>
              <li>Instalamos el conector de Ágora, el servidor y las tablets, y formamos a la barra.</li>
              <li>
                A la vez medimos <b>«el hoy», sin FredOnBoard</b>: espera en barra y venta por pasajero en el Bajamar y el Bañaderos.
              </li>
            </ul>
          </>
        )
      case 2:
        return (
          <>
            {cab}
            <ul>
              <li>
                FredOnBoard arranca en el <b>Bajamar Express</b>.
              </li>
              <li>
                El <b>Bañaderos Express</b> sigue igual: es el grupo de control.
              </li>
            </ul>
          </>
        )
      case 3:
        return (
          <>
            {cab}
            <div className="medimos">
              <div className="med">
                <span className="k">1</span>
                <b>Adopción</b>
                <span>Parte del pasaje que pide por la app. Empieza de cero el {diaMes(inicioServicio)}.</span>
              </div>
              <div className="med">
                <span className="k">2</span>
                <b>
                  Espera en barra<span className="pr-etiqueta">Ejemplo: ~10 % menos</span>
                </b>
                <span>Frente a la línea base y al Bañaderos.</span>
              </div>
              <div className="med">
                <span className="k">3</span>
                <b>
                  Venta por pasajero<span className="pr-etiqueta">Objetivo: +{num(OBJETIVO_PILOTO * 100)} %</span>
                </b>
                <span>Frente a la línea base y al Bañaderos.</span>
              </div>
              <div className="med">
                <span className="k">4</span>
                <b>Carga de la tripulación</b>
                <span>Encuesta semanal frente a la de la línea base.</span>
              </div>
            </div>
            <div className="juntos">Los umbrales los fijamos juntos.</div>
          </>
        )
      case 4:
        return (
          <>
            {cab}
            <ul>
              <li>Cerramos el servicio y reunimos los datos de las {SEMANAS_SERVICIO} semanas.</li>
              <li>
                Comparamos con la <b>línea base</b> (el antes) y con el <b>Bañaderos</b> (el control).
              </li>
            </ul>
          </>
        )
      default:
        return (
          <>
            {cab}
            <div className="pr-salidas">
              {(
                [
                  ['go', '↗', 'Escalar', 'si se alcanzan los umbrales'],
                  ['adj', '↻', 'Ajustar y repetir', 'una sola vez, 2–4 semanas'],
                  ['stop', '■', 'Parar', 'si los datos no acompañan'],
                ] as const
              ).map(([c, s, t, d], i) => (
                <motion.div key={c} className={`salida ${c}`} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, ease: EASE, delay: 0.35 + i * 0.12 }}>
                  <span className="s">{s}</span>
                  <b>{t}</b>
                  <span>{d}</span>
                </motion.div>
              ))}
            </div>
            <p className="nota">Y se puede parar cualquier semana, sin esperar al final.</p>
          </>
        )
    }
  })()
  return (
    <div className="pr-pil-panel" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={paso}
          className={paso === total ? 'decide' : undefined}
          initial={{ opacity: 0, x: 28 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.35, ease: EASE }}
        >
          {cuerpo}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

/* «El reto, visto desde dentro»: una travesía de hoy en el Bajamar, con 3 momentos de fricción. Horas y frases de src/data/journey.ts */
const pasoJourney = (perfil: 'pasajero' | 'barra', titulo: string) => {
  const p = PERFILES_JOURNEY.find((x) => x.id === perfil)!.pasos.find((x) => x.titulo === titulo)
  if (!p) throw new Error(`journey.ts: no encuentro «${titulo}» (${perfil})`)
  return p
}
/** «Jueves · 08:40» → «08:40» */
const horaDe = (hora: string) => hora.match(/\d{1,2}:\d{2}/)?.[0] ?? hora
const minutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const pasosPasajero = PERFILES_JOURNEY.find((x) => x.id === 'pasajero')!.pasos
const TRAV_INICIO = horaDe(pasosPasajero.find((x) => x.fase === 'Embarque')!.hora)
const TRAV_FIN = horaDe(pasosPasajero[pasosPasajero.length - 1].hora)
/** Posición (0..1) de una hora en la línea de la travesía */
const enLinea = (hhmm: string) => (minutos(hhmm) - minutos(TRAV_INICIO)) / (minutos(TRAV_FIN) - minutos(TRAV_INICIO))

type IcoMomento = 'cola' | 'reloj' | 'caja'
const MOMENTOS: { reto: string; carril: 'pasajero' | 'barra'; ico: IcoMomento; hora: string; texto: string }[] = [
  { reto: 'Comprar más', carril: 'pasajero', ico: 'cola', ...(({ hora, dolor }) => ({ hora: horaDe(hora), texto: dolor }))(pasoJourney('pasajero', 'Pide sin levantarse')) },
  { reto: 'Esperar menos', carril: 'pasajero', ico: 'reloj', ...(({ hora, dolor }) => ({ hora: horaDe(hora), texto: dolor }))(pasoJourney('pasajero', 'Aviso y recogida en segundos')) },
  { reto: 'Sin añadir personal', carril: 'barra', ico: 'caja', ...(({ hora, dolor }) => ({ hora: horaDe(hora), texto: dolor }))(pasoJourney('barra', 'Prepara sin interrupciones')) },
]

/** Iconos planos de cada momento (amarillo y blanco sobre navy) */
function IcoTravesia({ ico }: { ico: IcoMomento }) {
  const Y = C.yellow
  return (
    <svg viewBox="0 0 64 64" aria-hidden focusable="false">
      {ico === 'cola' && (
        <>
          {[10, 26, 42].map((x, i) => (
            <g key={x} opacity={i === 2 ? 1 : 0.55}>
              <circle cx={x + 6} cy={22} r={6} fill={i === 2 ? Y : '#fff'} />
              <path d={`M${x - 3} 50 a9 12 0 0 1 18 0Z`} fill={i === 2 ? Y : '#fff'} />
            </g>
          ))}
          <path d="M6 56 h52" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.5} />
        </>
      )}
      {ico === 'reloj' && (
        <>
          <circle cx={32} cy={34} r={22} fill="none" stroke="#fff" strokeWidth={5} />
          <path d="M32 20 v14 l9 7" stroke={Y} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M26 7 h12" stroke="#fff" strokeWidth={5} strokeLinecap="round" />
        </>
      )}
      {ico === 'caja' && (
        <>
          <rect x={14} y={10} width={30} height={14} rx={3} fill="#fff" />
          <rect x={8} y={28} width={48} height={24} rx={4} fill={Y} />
          {[16, 26, 36].map((x) => (
            <rect key={x} x={x} y={34} width={6} height={5} rx={1} fill={C.navy} />
          ))}
          <rect x={46} y={34} width={4} height={12} rx={1} fill={C.navy} />
          <path d="M4 56 h56" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.5} />
        </>
      )}
    </svg>
  )
}

/** Línea de la travesía: embarque → llegada, con los momentos arriba (pasajero) y abajo (barra). */
function TravesiaHoy({ paso }: { paso: number }) {
  // Hueco de cada tarjeta, en % del ancho: termina un poco a la derecha de su marca; si ya hay una tarjeta en el carril, va a continuación.
  const huecos: { left: number; right: number }[] = []
  const finCarril: Record<string, number> = {}
  MOMENTOS.forEach((m) => {
    const x = enLinea(m.hora) * 100
    const previo = finCarril[m.carril]
    const h = previo === undefined ? { left: Math.max(24, x - 42), right: Math.max(0, 100 - x - 2) } : { left: previo + 2, right: 0 }
    finCarril[m.carril] = 100 - h.right
    huecos.push(h)
  })
  const ultimo = paso >= 1 ? enLinea(MOMENTOS[Math.min(paso, MOMENTOS.length) - 1].hora) : 0
  return (
    <div className="pr-viaje">
      <div className="carril-et arriba">
        <Icon name="users" size={30} /> El pasajero
      </div>
      <div className="carril-et abajo">
        <Icon name="food" size={30} /> En la barra
      </div>
      <div className="linea">
        <motion.div className="hecho" initial={false} animate={{ scaleX: ultimo }} transition={{ duration: 0.7, ease: EASE }} />
        <motion.div className="barco" initial={false} animate={{ left: `${ultimo * 100}%`, x: ultimo > 0 ? -112 : 0 }} transition={{ duration: 0.7, ease: EASE }}>
          <FerrySvg />
        </motion.div>
      </div>
      <div className="extremo ini">
        <b>{TRAV_INICIO}</b> Embarque · Santa Cruz
      </div>
      <div className="extremo fin">
        <b>{TRAV_FIN}</b> Llegada · Agaete
      </div>
      {MOMENTOS.map((m, i) => {
        const x = enLinea(m.hora) * 100
        const ver = paso >= i + 1
        return (
          <div key={m.reto}>
            <Revela ver={ver} className={`marca ${m.carril}`}>
              <span className="pin" style={{ left: `${x}%` }} />
              <span className="conector" style={{ left: `${x}%` }} />
            </Revela>
            <Revela ver={ver} retardo={0.1} className={`momento ${m.carril}`}>
              <div className="caja-m" style={{ left: `${huecos[i].left}%`, right: `${huecos[i].right}%` }}>
                <div className="cab">
                  <span className="ico">
                    <IcoTravesia ico={m.ico} />
                  </span>
                  <b className="h">{m.hora}</b>
                  <span className="pild">{m.reto}</span>
                </div>
                <q>{m.texto}</q>
              </div>
            </Revela>
          </div>
        )
      })}
    </div>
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

/** Franjas del inicio de la travesía que la barra dedica a los pre-pedidos (solo dibujo: no se rotula ninguna cifra) */
const FRANJAS_PREPEDIDO = 2

/**
 * Director de líneas · embarque: línea de tiempo de la travesía (minutos) con dos tramos, ANTES del embarque y
 * DURANTE el trayecto, y dos carriles que se solapan en el tiempo: «Pedidos que entran» (amarillo) y «Barra prepara
 * y entrega» (franjas azules). Pasos: 0 eje y tramos · 1 pedidos que entran · 2 barra y flechas · 3 cierre.
 */
function LineaTravesia({ paso }: { paso: number }) {
  const uid = useId().replace(/:/g, '')
  const D = totales.duracionMin // 80
  const ANTES = 30 // ancho del tramo «antes» en minutos de dibujo (no se rotula)
  const x = (m: number) => 60 + ((m + ANTES) / (D + ANTES)) * 1560
  const cierre = D - PROTO.cierreAntesLlegada // 60
  const nFranjas = cierre / PROTO.franjaMin // 12
  const fw = x(PROTO.franjaMin) - x(0)
  const centroFranja = (i: number) => x(i * PROTO.franjaMin) + fw / 2
  const centroAntes = (x(-ANTES) + x(0) - 10) / 2
  const centroDurante = (x(0) + x(D)) / 2
  const ver = (n: number) => ({ opacity: paso >= n ? 1 : 0, transition: 'opacity .5s' })
  const P = { y: 150, h: 56 } // carril «Pedidos que entran»
  const B = { y: 286, h: 56 } // carril «Barra prepara y entrega»
  const EJE = 448
  // Flechas de los pedidos nuevos (a bordo) hacia franjas posteriores a las de los pre-pedidos
  const nuevas = [4, 7, 10].filter((i) => i < nFranjas)
  const flecha = `url(#${uid}f)`
  return (
    <svg
      className="pr-travesia amplia"
      viewBox="0 0 1680 540"
      role="img"
      aria-label={`Línea de tiempo de la travesía: se pide antes del embarque y durante el trayecto, hasta ${PROTO.cierreAntesLlegada} minutos antes de atracar; la barra prepara los pre-pedidos mientras recibe pedidos nuevos`}
    >
      <defs>
        <marker id={`${uid}f`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 Z" fill={C.navy} />
        </marker>
      </defs>

      {/* Tramos: ANTES del embarque / DURANTE el trayecto (siempre visibles) */}
      <text x={centroAntes} y={32} textAnchor="middle" className="t1">
        <tspan className="may">ANTES</tspan> del embarque
      </text>
      <text x={centroAntes} y={68} textAnchor="middle" className="t3">
        desde casa o el puerto
      </text>
      <text x={centroDurante} y={32} textAnchor="middle" className="t1">
        <tspan className="may">DURANTE</tspan> el trayecto
      </text>
      <text x={centroDurante} y={68} textAnchor="middle" className="t3">
        a bordo, desde que zarpa
      </text>
      <path d={`M${x(-ANTES)} 98 V86 H${x(0) - 10} V98`} fill="none" stroke={C.navy} strokeWidth={3} />
      <path d={`M${x(0) + 10} 98 V86 H${x(D)} V98`} fill="none" stroke={C.navy} strokeWidth={3} />
      {/* Separación de tramos: la zarpada */}
      <line x1={x(0)} y1={86} x2={x(0)} y2={EJE} stroke={C.navy} strokeWidth={3} strokeDasharray="6 8" opacity={0.5} />

      {/* Carril 1 · Pedidos que entran: antes (amarillo claro) y durante (franja amarilla hasta el cierre) */}
      <g style={ver(1)}>
        <text x={x(-ANTES)} y={P.y - 16} className="t4">
          PEDIDOS QUE ENTRAN
        </text>
        <rect x={x(-ANTES)} y={P.y} width={x(0) - x(-ANTES) - 10} height={P.h} rx={10} fill="#fff4c2" stroke={C.yellow} strokeWidth={3} />
        <text x={centroAntes} y={P.y + 38} textAnchor="middle" className="t2">
          Pre-pedidos
        </text>
        <rect x={x(0) + 10} y={P.y} width={x(cierre) - x(0) - 14} height={P.h} rx={10} fill={C.yellow} />
        <text x={(x(0) + x(cierre)) / 2 + 3} y={P.y + 38} textAnchor="middle" className="t2">
          Pedidos nuevos a bordo
        </text>
      </g>

      {/* Carril 2 · Barra prepara y entrega: franjas de PROTO.franjaMin; las primeras llevan los pre-pedidos (borde amarillo claro) */}
      <g style={ver(2)}>
        <text x={x(-ANTES)} y={B.y + 22} className="t4">
          BARRA
        </text>
        <text x={x(-ANTES)} y={B.y + 52} className="t4">
          PREPARA Y ENTREGA
        </text>
        {Array.from({ length: nFranjas }, (_, i) => (
          <rect key={i} x={x(i * PROTO.franjaMin) + 3} y={B.y} width={fw - 6} height={B.h} rx={6} fill={i % 2 ? '#5576ad' : C.navy} />
        ))}
        {Array.from({ length: Math.min(FRANJAS_PREPEDIDO, nFranjas) }, (_, i) => (
          <rect key={i} x={x(i * PROTO.franjaMin) + 3} y={B.y} width={fw - 6} height={12} rx={5} fill="#fff4c2" stroke={C.yellow} strokeWidth={2} />
        ))}
        {/* Flechas: los pre-pedidos (curva) van a las primeras franjas; los nuevos (rectas), a las siguientes */}
        <path
          d={`M${x(0) - 80} ${P.y + P.h + 6} C${x(0) - 80} ${B.y - 10}, ${centroFranja(0)} ${P.y + P.h + 20}, ${centroFranja(0)} ${B.y - 10}`}
          fill="none"
          stroke={C.navy}
          strokeWidth={4}
          markerEnd={flecha}
        />
        {nuevas.map((i) => (
          <line key={i} x1={centroFranja(i)} y1={P.y + P.h + 8} x2={centroFranja(i)} y2={B.y - 10} stroke={C.navy} strokeWidth={4} markerEnd={flecha} />
        ))}
        <text x={(x(0) + x(cierre)) / 2} y={B.y + B.h + 42} textAnchor="middle" className="t2">
          Prepara los pre-pedidos mientras recibe nuevos
        </text>
        <text x={(x(0) + x(cierre)) / 2} y={B.y + B.h + 78} textAnchor="middle" className="t3">
          Franjas de {PROTO.franjaMin} min · recogida en barra con QR, sin cola
        </text>
      </g>

      {/* Cierre anticipado */}
      <g style={ver(3)}>
        <rect x={x(cierre) + 4} y={P.y} width={x(D) - x(cierre) - 4} height={P.h} rx={10} fill="#fde3d3" stroke={C.naranja} strokeWidth={3} strokeDasharray="8 6" />
        <text x={(x(cierre) + x(D)) / 2 + 2} y={P.y + 38} textAnchor="middle" className="t2 nar">
          Cerrado
        </text>
        <line x1={x(cierre)} y1={P.y - 8} x2={x(cierre)} y2={EJE + 14} stroke={C.naranja} strokeWidth={5} />
        <text x={x(D)} y={P.y - 16} textAnchor="end" className="t2 nar">
          Cierre de pedidos: {PROTO.cierreAntesLlegada} min antes de atracar
        </text>
        <text x={x(D)} y={534} textAnchor="end" className="t3">
          Nada pendiente al desembarcar
        </text>
      </g>

      {/* Eje: zarpa y atraca (siempre visibles) */}
      <line x1={x(-ANTES)} y1={EJE} x2={x(D)} y2={EJE} stroke="#cfd6e4" strokeWidth={6} strokeLinecap="round" />
      <line x1={x(0)} y1={EJE - 18} x2={x(0)} y2={EJE + 18} stroke={C.navy} strokeWidth={5} />
      <circle cx={x(D)} cy={EJE} r={13} fill={C.navy} />
      <text x={x(0)} y={EJE + 50} textAnchor="middle" className="t3">
        Zarpa · minuto 0
      </text>
      <text x={x(D)} y={EJE + 50} textAnchor="end" className="t2">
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

/** Equipo: la misma foto de perfil de GitHub que usa «Conoce al equipo» en la portada; si no carga, las iniciales sobre fondo de marca. */
function Foto({ m }: { m: Miembro }) {
  const [fallo, setFallo] = useState(!m.github)
  const iniciales = m.nombre
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
  return (
    <div className="pr-foto">
      {fallo ? <span className="ini">{iniciales}</span> : <img src={`https://github.com/${m.github}.png?size=320`} alt={m.nombre} onError={() => setFallo(true)} />}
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
      '«¿Cuántos de ustedes han hecho cola en la cafetería del Bajamar?» (clic) «Levanten la mano. Sin miedo.»',
      'Si alguien la levanta: «¿Y cuánto tardaron? … Guarden ese recuerdo: dentro de un cuarto de hora van a pedir sin levantarse de esta silla.»',
      'Si nadie la levanta: «Nadie. Normal: la mayoría de los pasajeros ni lo intenta. Ahora veremos cuántos.»',
      'Antes de pulsar, despacio y mirando a la pantalla: «Ahora imaginen que mañana ya no hay cola.» (pasad) Arranca el anuncio.',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide pr-gancho">
        <Logos />
        <Rotulo>FredOnBoard · Equipo Shiro · Zetta10</Rotulo>
        <h1 className="pr-h1">
          ¿Cuántos de ustedes han hecho cola en la cafetería <em>del Bajamar?</em>
        </h1>
        <Revela ver={paso >= 1}>
          <p className="mano">Levanten la mano. Sin miedo.</p>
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
    tiempo: '0:35–1:30',
    notas: [
      'ANUNCIO. Dejad que corra (unos 50 segundos). No habléis encima hasta el zoom out final. La barra espaciadora lo pausa y lo reanuda (y, cuando ha terminado, vuelve a avanzar); → o clic avanzan siempre.',
      'Cuando termine, encended la luz y una sola frase: «Esto es lo que vería Carmen en su móvil, de Santa Cruz a Agaete. Durante el próximo cuarto de hora, todos ustedes son Carmen.»',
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

  /* Les presentamos FredOnBoard */
  {
    id: 'presentamos',
    titulo: 'Les presentamos FredOnBoard',
    tema: 'clara',
    pasos: 0,
    tiempo: '1:30–2:15',
    notas: [
      'PRESENTACIÓN. Una frase, despacio: «FredOnBoard es el compañero de viaje digital de Fred. Olsen Express.»',
      'Señalad la línea del reto y leedla despacio: «Ustedes lo dijeron así: comprar más, esperar menos, sin añadir personal.» Pausa. «Ese es el criterio con el que queremos que nos juzguen hoy.»',
      'Señalad las tarjetas de izquierda a derecha: «Tres perfiles, un mismo pedido. El pasajero pide sin levantarse y recoge sin cola. La barra lo recibe ordenado por franja. Y el manager ve el barco en vivo.»',
      'Remate: «Comprar más, esperar menos, sin añadir personal. Esa frase la van a oír varias veces hoy, y al final les pediremos que la comprueben ustedes.»',
      'Si os preguntan de dónde sale el reto: del resumen que publicó la prensa el 31 de octubre (PortalCruceros).',
    ],
    contenido: () => (
      <div className="pr-slide">
        <Logos claro />
        <Rotulo>Les presentamos</Rotulo>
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
              ['phone', 'Pasajero', 'Pide sin levantarte y recoge sin cola', 'amarilla'],
              ['food', 'Barra', 'Recibe los pedidos ordenados por franjas', 'navy'],
              ['trend', 'Manager', 'Gestiona el barco con datos en tiempo real', 'naranja'],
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

  /* Contexto: el reto visto desde dentro (una travesía de hoy) */
  {
    id: 'problema',
    titulo: 'El reto, visto desde dentro',
    tema: 'oscura',
    pasos: MOMENTOS.length,
    tiempo: '2:15–3:15',
    notas: [
      `PUENTE CON LA ANTERIOR. «Acabamos de decir el reto en una frase. Esto ustedes lo ven en los números; nosotros nos fuimos a verlo desde dentro: una travesía de mañana en el Bajamar Express, de Santa Cruz a Agaete.» Señalad la línea: embarque a las ${TRAV_INICIO}, llegada a las ${TRAV_FIN}.`,
      `(clic 1) COMPRAR MÁS. «${MOMENTOS[0].hora}. La pasajera quiere un café. Tiene que levantarse, hacer cola y, a veces, descubrir que lo que quería se ha agotado. Muchos no compran por eso: es una venta que ya estaba a bordo y se pierde.» Si preguntan por la cifra: con ${eur(totales.consumoPorPasajero, 2)} por pasajero y ${eur(totales.ticketMedio, 2)} de ticket medio, solo compra algo ≈ ${pct(derivados.tasaCompra)} de los pasajeros (cálculo propio, gasto por pasajero ÷ ticket medio).`,
      `(clic 2) ESPERAR MENOS. «${MOMENTOS[1].hora}. Ha pedido. Y ahora espera de pie, junto a la barra, sin saber cuándo estará listo.» Si preguntan: el ${pct(pesoManana)} de la facturación es de mañana (${franjas[0].horas}), justo cuando se forma la cola.`,
      `(clic 3) SIN AÑADIR PERSONAL. «Y a la misma hora, ${MOMENTOS[2].hora}, al otro lado de la barra: la tripulación toma nota, cobra y prepara a la vez. Eso es lo que alarga la cola, y no se arregla poniendo a más gente.» Si preguntan: ${totales.cafeterias} cafeterías para hasta ${num(totales.capacidadPax)} plazas en ${totales.duracionMin} minutos; ${eur(totales.facturacion)} en cuatro meses (ene–abr 2026).`,
      'Pausa y leed el remate: «¿Alguien lo ha resuelto ya? Fuimos a mirar fuera.» Pasad a la siguiente. Cuidado al hablar: en el Bajamar no hay asiento asignado; decid «sin levantarse», «la mesa» o «el salón».',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>El reto, visto desde dentro · Bajamar Express, hoy</Rotulo>
        <h2 className="pr-h2" style={{ fontSize: 68, marginTop: 18 }}>
          Una travesía de hoy, <em>momento a momento</em>
        </h2>
        <div className="pr-viaje-reto">
          <span className="et">El reto</span>
          {MOMENTOS.map((m, i) => (
            <span key={m.reto} className={`parte${paso >= i + 1 ? ' on' : ''}`}>
              {m.reto}
            </span>
          ))}
        </div>
        <Entra i={0}>
          <TravesiaHoy paso={paso} />
        </Entra>
        <Revela ver={paso >= MOMENTOS.length} className="pr-puente-sig" retardo={0.6}>
          ¿Alguien lo ha resuelto ya? <em>Fuimos a mirar fuera →</em>
        </Revela>
        <Pie>
          <Mas to="/journey">Producto › User journey</Mas> y <Mas to="/datos">Evidencia › Datos Bajamar</Mas>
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
    tiempo: '3:15–4:25',
    notas: [
      `BENCHMARK. «Antes de diseñar nada, miramos fuera: ${nNavieras} navieras y ${nReferentes} referentes de Click & Collect. Tres cosas que aprendimos.»`,
      `Interacción pactada: «¿Cuántas de esas ${nNavieras} navieras creen que dejan pedir comida a bordo con el móvil?» Esperad dos o tres respuestas. (clic) «Ninguna verificada. Cero. Serían los primeros.» Si preguntan: lo más cercano es el pre-pedido en la app de Molslinjen, en una sola ruta danesa.`,
      '(clic) «Y a otros ya les funciona. Iberia Express con Immfly: +42 % de ticket medio al pedir desde el asiento. La preventa de LEVEL, +25 % de ingresos a bordo. Un estadio, el de los Tampa Bay Rays, +44 % de gasto por asistente.» Decidlo claro: «Son datos de los proveedores, sin auditar. Por eso les proponemos un piloto que lo mida de verdad.»',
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
              <h3>Serían los primeros</h3>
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
              <h3>En otras industrias ya funciona</h3>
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
    titulo: 'Giro: les hablamos a ustedes',
    tema: 'oscura',
    pasos: 1,
    tiempo: '4:25–5:05',
    notas: [
      'GIRO. Bajad el ritmo. «Hoy no vamos a hablar sobre pasajeros.» Pausa de dos segundos. «Hoy vamos a centrarnos en ustedes.»',
      '(clic) Nombrad cada perfil mirando a esa persona o a ese grupo, uno a uno: «Director de líneas… directora de personas… servicios a bordo… marketing… y equipo de selección.»',
      'Leed en voz alta la línea pequeña, sin prisa, mirando a la sala: «Anticipamos las preguntas clave que creemos que tienen, y queremos escuchar sus dudas e impresiones. Si no acertamos, corríjannos.» Decirlo rompe la cuarta pared: deja de ser un pitch y pasa a ser una conversación.',
      '«Vamos a contestarlas una a una, con datos. Y si su pregunta es otra, nos la hacen en el Demo Day.»',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide pr-giro">
        <Rotulo>Un cambio de planes</Rotulo>
        <h1 className="pr-h1">
          Hoy no vamos a hablar sobre pasajeros. <em>Hoy vamos a centrarnos en ustedes.</em>
        </h1>
        <Revela ver={paso >= 1}>
          <div className="pr-tarjetas pr-perfiles">
            {PERFILES.map((p, i) => (
              <Tarjeta key={p.nombre} franja={p.franja} titulo={p.nombre}>
                <Sticker id={p.sticker} fondo={p.fondo} rot={p.rot} ver={paso >= 1} i={i} />
              </Tarjeta>
            ))}
          </div>
          <p className="pr-honesta">Anticipamos preguntas clave y escuchamos sus dudas e impresiones.</p>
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
    tiempo: '5:05–5:30',
    notas: [
      'DIRECTOR DE LÍNEAS. Hablad mirándole a él. Leed la pregunta en voz alta.',
      `Interacción pactada: «Hoy el ticket medio del Bajamar es de ${eur(totales.ticketMedio, 2)} y el gasto por pasajero, ${eur(totales.consumoPorPasajero, 2)}. ¿Cuánto tendría que subir para que les interesara? No respondan todavía: les contestamos en tres partes. El ticket, el embarque y la flota.»`,
    ],
    contenido: () => (
      <SoloPregunta
        perfil="el director de líneas"
        pregunta={`¿Cuánto sube el ticket medio y qué le pasa al embarque?`}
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
    tiempo: '5:30–6:25',
    notas: [
      `EL TICKET. «Hoy: ${eur(totales.ticketMedio, 2)} de ticket medio y ${eur(totales.consumoPorPasajero, 2)} de gasto por pasajero, con las ventas reales de enero a abril.»`,
      `(clic) «El objetivo del piloto es un +10 % de venta por pasajero: de ${eur(totales.consumoPorPasajero, 2)} a ${eur(gastoObjetivo, 2)}, sin bajar el ticket medio. Es un objetivo, no una promesa: el piloto lo mide contra el Bañaderos, que hace de control.»`,
      '(clic) «¿En qué nos basamos? En palancas que ya están en el prototipo: el pre-pedido antes de embarcar, los combos, como bollería más bebida caliente, y la sugerencia al pedir: si llevas café, te ofrece el combo. Y en que al sector ya le funciona, como vieron con Iberia Express. Nosotros nos marcamos un 10 %, prudente.»',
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
    pasos: 3,
    tiempo: '6:25–7:05',
    notas: [
      '«¿Y el embarque? No se toca.» Señalad la línea: a la izquierda, ANTES del embarque; la raya discontinua es la zarpada; a la derecha, DURANTE el trayecto, hasta que atraca.',
      '(clic) «Se puede pedir en los dos tramos: ANTES, desde casa o desde el puerto, y DURANTE el trayecto, ya a bordo. Esta franja amarilla son los pedidos que siguen entrando mientras navegan.»',
      `(clic) «Abajo, la cafetería. Al zarpar ya tiene los pre-pedidos: los prepara para las primeras franjas de ${PROTO.franjaMin} minutos y, al mismo tiempo, le entran los pedidos nuevos, que van a las franjas siguientes. Los dos flujos se solapan, sin colas: cada pasajero recoge en barra con su QR.» Señalad las flechas: la curva es la de los pre-pedidos; las rectas, las de los nuevos.`,
      `(clic) «Y los pedidos se cierran ${PROTO.cierreAntesLlegada} minutos antes de atracar. Nada queda pendiente al desembarcar: la rotación del barco no cambia.» Así está configurado en el prototipo.`,
      'Remate (solo de palabra): «Desde mayo tienen competencia en Tenerife–Gran Canaria. Esto es un diferencial de experiencia que hoy no tiene nadie en la ruta.»',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Para el director de líneas · 2 de 3 · El embarque</Rotulo>
        <h2 className="pr-h2">
          <em>0 cambios</em> en el embarque
        </h2>
        <LineaTravesia paso={paso} />
        <Revela ver={paso >= 3} className="pr-lema">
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
    tiempo: '7:05–7:45',
    notas: [
      '«¿Y si funciona? No se lanza en toda la flota de golpe: va por oleadas, buque a buque.»',
      '«Primero, el piloto en el Bajamar.» (clic) «Después, su gemelo, el Bañaderos, que durante el piloto hace de control.»',
      `(clic) «Luego, el resto de la alta velocidad: ${nAltaVelocidad} buques rápidos en total, con la misma plantilla del piloto.» (clic) «Y al final, el ferry y los miniferris, que necesitan su propio modo de servicio.»`,
      '«El plan de implementación de la web da a esta fase de 6 a 12 meses. Y su flota movió 4 millones de pasajeros en 2025.»',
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
    tiempo: '7:45–8:55',
    notas: [
      'DIRECTORA DE PERSONAS. Cambiad de orador si lo tenéis pactado; mirad a la directora.',
      'Interacción pactada: «Si mañana le dijeran a la tripulación del Bajamar "llega una app", ¿qué cara pondrían?» Dejad que conteste o que sonría. «Exacto. Por eso empezamos por ellos.»',
      '(clic) «Lo primero: no cambia ninguna función. El camarero sigue preparando y atendiendo como hoy. Lo único que cambia es por dónde entra el pedido: por la tablet de barra en lugar de por el mostrador, ya ordenado por franjas.»',
      '«Y no es algo nuevo para ellos. Quien trabaja en restauración ya conoce el Click & Collect: la comida a domicilio, las cadenas de comida rápida… La curva de aprendizaje es corta.»',
      '«Y la barra manda: si hay pico, pausa los pedidos de la app con un toque. Y si se acaba algo, lo marca como agotado igual de rápido. Las dos cosas ya funcionan en el prototipo.»',
      'Remate, mirando a la directora: «Cualquier cambio de funciones lo hablaríamos con la representación de los trabajadores desde el primer día, como marca su convenio.» Queremos que la tripulación lo vea como un apoyo, no como un control.',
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
            <p>El Click &amp; Collect no es nuevo: la comida a domicilio y las cadenas de comida rápida ya lo usan.</p>
          </Tarjeta>
          <Tarjeta franja="naranja" titulo="La barra manda" dato="1 toque">
            <p>Para pausar los pedidos de la app si hay pico, o para marcar un agotado.</p>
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
    tiempo: '8:55–9:35',
    notas: [
      'SERVICIOS A BORDO. Mirad al equipo de servicios a bordo.',
      'Interacción pactada: «¿Quién de servicios a bordo ha cuadrado una caja después del pico de desayunos?» Esperad manos. «Pues esto no les añade una caja más que cuadrar.»',
      '(clic) «Sin sistema paralelo: Ágora sigue mandando. FredOnBoard lee de su caja la carta, los precios y el stock, y escribe cada pedido como una venta más, con su método de pago.»',
      '«Por lo que han publicado, están migrando a un nuevo programa de compras y ventas. Si el día de mañana la caja es otra, cambia el conector, no el servicio ni la barra.»',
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
            <span>su caja</span>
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
          <em>Ágora</em> coge prioridad y <em>FredOnBoard</em> se adapta.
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
    tiempo: '9:35–10:35',
    notas: [
      '«¿Se acaba algo? Se lo contamos con un ejemplo: esta mañana teníamos 10 bocadillos.»',
      '(clic) «Se venden 5 en la caja de Ágora y 5 por la app. Como el stock es uno solo, el de su caja, en cuanto se acaban FredOnBoard deja de ofrecerlos.» Esto depende de la integración con Ágora.',
      `(clic) «Pero no hace falta llegar a cero. Hay un umbral de seguridad: la app deja de vender cuando quedan ${PROTO.umbralStock}, que se quedan para la barra.» El umbral ya está en el prototipo y se cambia desde el panel del manager.`,
      '(clic) «Y si quieren ir más allá, un cupo: solo un porcentaje del stock se ofrece por la app, para no pisar la venta en barra.» Moved el deslizador si queréis. Decidlo claro: «Este cupo es configurable: es un parámetro que fijaríamos con ustedes en la integración.»',
      `Si sobra tiempo: en el prototipo también hay un tope de ${PROTO.topePorFranja} pedidos por franja y cafetería, y la mañana es el ${pct(pesoManana)} de la facturación, justo donde empieza el piloto.`,
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Para servicios a bordo · todo parametrizable</Rotulo>
        <h2 className="pr-h2" style={{ fontSize: 64 }}>
          Un solo stock, <em>y las reglas las ponen ustedes</em>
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
    tiempo: '10:35–10:50',
    notas: [
      'MARKETING. Mirad al perfil de marketing y leed la pregunta.',
      `Interacción pactada (si no la hacéis en las diapositivas siguientes): «¿Cuántos de ustedes son socios de Fred. Olsen Plus? Levanten la mano.» «Fred. Olsen Plus tiene ${num(FO_OFICIAL.sociosPlus)} socios. A todos queremos llegar sin pedirles que instalen nada.»`,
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
    tiempo: '13:50–14:50',
    notas: [
      'EQUIPO DE SELECCIÓN. Aquí no evalúan solo la solución: os evalúan a vosotros. «No les vamos a contar adjetivos. Cada uno les va a decir en una frase qué ha hecho.»',
      '(clic) Una frase por persona, cada uno al señalar su foto (rol + qué hizo en FredOnBoard + vínculo con Canarias):',
      'Esther: «Soy Esther, data & AI engineer y project manager. He coordinado el equipo y la parte de datos e IA, y soy de Tenerife.»',
      'Enrique Ghijs: «Soy Enrique, desarrollador fullstack y antropólogo. [Lo que hiciste en el proyecto: una pieza, una decisión o un problema resuelto], desde Canarias.»',
      'Enrique Gómez: «Soy Enrique, estudiante de Ingeniería Informática en La Laguna. [Lo que hiciste en el proyecto].»',
      'Raúl: «Soy Raúl, estudiante de Ingeniería Informática en La Laguna. [Lo que hiciste en el proyecto].»',
      'Preparad y ensayad esa frase antes del día: concreta, no un adjetivo. Si falta alguien, la dice quien coordina.',
    ],
    contenido: ({ paso }) => (
      <Perfil perfil="el equipo de selección" pregunta="¿Qué aportaría cada uno de ustedes a Fred. Olsen?" paso={paso} pastilla={null} pie={<Mas to="/?s=equipo">Inicio › Equipo</Mas>}>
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
    tiempo: '14:50–15:25',
    notas: [
      `«Y esto es lo que hicimos juntos en 24 horas: un prototipo funcional de tres perfiles, un benchmark de ${nNavieras} navieras y ${nReferentes} referentes, un plan de implementación, un piloto y un plan de comunicación con ${nPiezas} piezas.»`,
      '(clic) «Y sabemos sacarle partido a la IA: el vídeo del principio, la campaña y esta misma presentación los hemos dirigido con ella. Nosotros decidimos qué contar y cómo; la IA nos ayudó a producirlo en días, no en semanas.»',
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
          <span className="tit">
            <span className="t">Y sabemos sacarle partido a la IA</span>
            <span className="st">El vídeo, la campaña y esta presentación los hemos dirigido con ella.</span>
          </span>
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

  /* El piloto: recorrido paso a paso por el calendario hasta el día de la decisión (incluye la decisión) */
  {
    id: 'piloto',
    titulo: 'El piloto',
    tema: 'clara',
    pasos: PASOS_PILOTO.length,
    tiempo: '15:25–16:55',
    notas: [
      `PILOTO (15:25–15:40). «No les pedimos que nos crean. Les pedimos seis semanas.» «Bajamar Express, una cafetería y la franja de mañana. ${SEMANAS_PREP} semanas de preparación y línea base, ${SEMANAS_SERVICIO} de servicio y una de análisis. Y un grupo de control: el Bañaderos Express.» Señalad el calendario y sus tres colores. Las fechas suponen que empezamos el ${fechaCompleta(inicio)}: son orientativas, sujetas a la agenda de Fred. Olsen y a la de los proveedores.`,
      `(clic 1 · hasta 15:55) «Paso 1: el ${fechaLarga(inicio)} arrancamos. Hasta el ${fechaLarga(fasePrep.hasta)} instalamos el conector de Ágora, el servidor y las tablets, y formamos a la barra. Y a la vez medimos cómo está hoy, sin FredOnBoard: la espera en barra y la venta por pasajero, en el Bajamar y en el Bañaderos. Esa es la línea base: la foto del antes.»`,
      `(clic 2 · hasta 16:05) «Paso 2: el ${fechaLarga(inicioServicio)}, primer día con servicio. FredOnBoard arranca en el Bajamar; el Bañaderos sigue como siempre y hace de control.»`,
      `(clic 3 · hasta 16:30) «Paso 3: ${SEMANAS_SERVICIO} semanas de servicio, hasta el ${fechaLarga(faseServicio.hasta)}. Medimos cuatro cosas: adopción, espera en barra, venta por pasajero y carga de la tripulación. La adopción empieza de cero; las otras tres se comparan con la línea base y con el Bañaderos.» Leed solo los titulares. «Los umbrales los fijamos juntos antes de empezar.»`,
      `(clic 4 · hasta 16:40) «Paso 4: la semana del ${fechaLarga(faseAnalisis.desde)}, análisis. Comparamos los datos con la línea base y con el Bañaderos.»`,
      `(clic 5 · hasta 16:55) Despacio: «Paso 5: ${diaDecisionTexto}. Ese día deciden ustedes, con datos. Tres salidas. Escalar, si lo que medimos alcanza los umbrales acordados. Ajustar y repetir, una sola vez y de dos a cuatro semanas. O parar. Y se puede parar cualquier semana, sin esperar al final.»`,
      `Interacción pactada (en el paso 3 o en el 5): «¿Qué número tendrían que ver el ${fechaLarga(diaDecision)} para decir que sí? Apúntenlo.»`,
      'Pausa. «Y para que no tengan que esperar a febrero para probarlo…» Pasad a la llamada a la acción.',
      'Si preguntan cómo se mide algo que aún no se ha desplegado: la línea base no mide FredOnBoard, mide el barco tal como está hoy. Si preguntan por qué bastan dos semanas de preparación: lo que depende de terceros (licencia del módulo de integración de Ágora, acuerdos de recogida y pago) se pide antes del arranque.',
      'Si preguntan por el ~10 % de la espera: es un ejemplo prudente. En el benchmark, un proveedor de navieras habla de hasta un 70 % menos de colas y, en estadios, Oracle estima +43 % de gasto si la espera baja a la mitad; son datos comerciales. La web del piloto propone umbrales de partida (p. ej., ≥ 5 % de adopción en las semanas 3 y 4 de servicio) para acordarlos con ustedes.',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>El piloto · Bajamar Express · franja de mañana · control: Bañaderos Express</Rotulo>
        <h2 className="pr-h2" style={{ fontSize: 60, marginTop: 14 }}>
          {SEMANAS_PREP + SEMANAS_SERVICIO} semanas para decidir <em>con datos</em>
        </h2>
        <Entra i={0} className="pr-pil">
          <div className="pr-pil-izq">
            <CalendarioPiloto paso={paso} />
            <RutaPiloto paso={paso} />
          </div>
          <PanelPiloto paso={paso} />
        </Entra>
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
    tiempo: '16:55–17:35',
    notas: [
      'LLAMADA A LA ACCIÓN. «FredOnBoard ya está desplegado. Una versión sencilla y abierta.»',
      'Leed la promesa despacio, cerrando el hilo de «Les presentamos»: «Hemos plantado cara al reto: comprar más, esperar menos, sin añadir personal. Ahora pongan a prueba la demo pidiendo y mirando en tiempo real.»',
      '(clic) Aparece el QR. «Saquen el móvil. Escaneen. Elijan un alias, el que quieran, y pidan. No hay que descargar nada ni registrarse.» Dejad el QR al menos 15 segundos en silencio.',
      'Primer pedido pactado: mirad al director de líneas. «¿Nos hacen el honor del primer pedido?» Si se presta, esperad a que confirme en su móvil. Si no, pide primero alguien del equipo con el alias «Carmen» para que la sala vea cómo funciona.',
      '(clic) «Y ahora, mírenlo llegar.» Pulsad «Abrir Demo Day»: la barra y el panel del manager se proyectan en directo. Buscad el alias del primer pedido y leedlo en voz alta.',
      'Cierre: «¿Quién lo ha conseguido? Levanten el móvil.» A partir de aquí, 10 minutos de Demo Day y preguntas.',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <div className="pr-cta">
          <div>
            <Rotulo>Demo Day · ahora mismo</Rotulo>
            <h1 className="pr-h1">
              FredOnBoard <em>ya está desplegado.</em>
            </h1>
            <p className="pr-lead">
              Hemos plantado cara al reto: <b>comprar más, esperar menos, sin añadir personal.</b> Ahora pongan a prueba la demo pidiendo y mirando en tiempo real.
            </p>
            <Revela ver={paso >= 2}>
              <Link className="pr-boton" to="/demoday" tabIndex={paso >= 2 ? 0 : -1}>
                Abrir Demo Day →
              </Link>
            </Revela>
          </div>
          <Revela ver={paso >= 1}>
            <div className="pr-qr">
              <span className="pr-pastilla">Pruébenlo</span>
              <QRCodeSVG value={urlVivo()} size={440} fgColor="#0b3478" marginSize={0} />
              <b>Saquen el móvil. Pidan. Mírenlo llegar.</b>
            </div>
          </Revela>
        </div>
      </div>
    ),
  },
]
