// Guion de la presentación FredOnBoard (Demo Day, 22-12-2026): diapositivas con sus datos.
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
import { totales, derivados, eur, num } from '../data/bajamar'
import { benchmarkA, benchmarkB } from '../data/benchmarks'
import { FO_OFICIAL } from '../data/canarias'
import { PIEZAS_CAMPANA } from '../data/campana'
import { EQUIPO, type Miembro } from '../data/equipo'
import { CABECERA_SEMANA, FASES, HITOS, MESES, MESES_PILOTO, SEMANAS_PREP, SEMANAS_SERVICIO, diaLunes, faseDe, fechaCorta, fechaLarga, hitoDe, inicio, inicioServicio, mismoDia, rango } from './calendarioPiloto'

export type Tema = 'oscura' | 'clara'
export type Contexto = { paso: number; activa: boolean }
export type Diapositiva = {
  id: string
  /** Título corto (etiqueta accesible de la diapositiva) */
  titulo: string
  tema: Tema
  /** Clics de revelado dentro de la diapositiva (0 = ninguno) */
  pasos: number
  contenido: (c: Contexto) => ReactNode
  /** Oculta el pie de ruta (Santa Cruz → Agaete); p. ej., en una diapositiva a pantalla completa */
  sinPie?: boolean
}

/* ------------------------------------------------------------------ cifras (todas del repo) */
const nNavieras = benchmarkA.empresas.length // 17
const nReferentes = benchmarkB.empresas.length // 39

/* ── Benchmark (3 diapositivas). Datos de src/data/benchmark_a_navieras.json y benchmark_b.json ── */
const sinParentesis = (nombre: string) => nombre.replace(/\s*\(.*\)\s*$/, '')
const naviera = (id: string) => {
  const e = benchmarkA.empresas.find((x) => x.id === id)
  if (!e) throw new Error(`benchmark A: no encuentro «${id}»`)
  // Baleària aparece dos veces: el grupo (Baleares y Estrecho) y Baleària Canarias
  return id === 'balearia-grupo' ? 'Baleària (Baleares)' : sinParentesis(e.nombre)
}
/* Agrupación según `click_collect` y `evaluacion.pedido_movil` de cada naviera */
const GRUPOS_NAVIERAS = [
  {
    t: 'Nada a bordo',
    d: 'Sin pedido de comida desde la app.',
    ids: ['fred-olsen-express', 'balearia-canarias-armas', 'stena-line', 'tallink-silja', 'corsica-ferries', 'po-ferries', 'bc-ferries', 'hurtigruten'],
  },
  {
    t: 'Solo antes de embarcar',
    d: 'Comidas prepagadas o vales con el billete.',
    ids: ['dfds', 'viking-line', 'brittany-ferries', 'corsica-linea', 'eckero-line', 'attica-group'],
  },
  {
    t: 'Algo a bordo, a medias',
    d: 'Pantallas táctiles, avisador o una sola ruta.',
    ids: ['balearia-grupo', 'condor-ferries', 'molslinjen'],
  },
]
if (GRUPOS_NAVIERAS.reduce((n, g) => n + g.ids.length, 0) !== benchmarkA.empresas.length) {
  throw new Error('GRUPOS_NAVIERAS no cubre todas las navieras del benchmark A')
}
/* Cifras de los proveedores (benchmark_b.json: immfly-iberia-express, LEVEL, tampa-bay-rays-shift4) */
const CASOS_BENCHMARK = [
  {
    sector: 'Aerolínea',
    quien: 'Iberia Express',
    cifra: 42,
    que: 'de ticket medio frente a la venta con carrito.',
    como: 'pedido desde el asiento, conectado a la caja y al stock.',
    franja: 'f-navy',
  },
  {
    sector: 'Aerolínea',
    quien: 'LEVEL',
    cifra: 25,
    que: 'de ingresos a bordo, y un 20 % menos de desperdicio.',
    como: 'preventa antes de volar; la usa el 45 % de los pasajeros.',
    franja: '',
  },
  {
    sector: 'Estadio',
    quien: 'Tampa Bay Rays',
    cifra: 44,
    que: 'de gasto por asistente en comida y bebida.',
    como: 'pedido móvil en los puestos de más tráfico.',
    franja: 'f-naranja',
  },
] as const
const SECTOR_REF: [string, string][] = [
  ['ferrocarril', 'Trenes'],
  ['aerolinea', 'Aviones'],
  ['crucero', 'Cruceros'],
  ['estadio', 'Estadios'],
  ['restauracion', 'Restauración'],
  ['aeropuerto', 'Aeropuertos'],
  ['plataforma-tech', 'Tecnología'],
  ['otro', 'Retail y eventos'],
]
const corto = (nombre: string) => sinParentesis(nombre).replace(/^Immfly \+ /, '')
const SECTORES_REFERENTES = SECTOR_REF.map(([id, t]) => ({
  t,
  nombres: benchmarkB.empresas.filter((e) => e.sector === id).map((e) => corto(e.nombre)),
})).filter((g) => g.nombres.length > 0)
/* Las 3 claves y de qué referentes salen (src/data/retos.ts) */
const CLAVES_BENCHMARK = [
  { t: 'Pedido conectado a la caja', d: 'Un solo catálogo y un solo stock: no se venden agotados.', de: ['Iberia Express', 'AirFi'] },
  { t: 'Franjas de recogida', d: 'Cada pedido tiene su hueco y la barra no se satura.', de: ['Skippio', 'OUIGO España'] },
  { t: 'Cierre anticipado', d: 'Se deja de pedir antes de llegar, para servirlo todo.', de: ['OUIGO España', 'Starbucks'] },
]
for (const c of CLAVES_BENCHMARK)
  for (const n of c.de)
    if (!SECTORES_REFERENTES.some((g) => g.nombres.includes(n))) throw new Error(`benchmark B: no encuentro «${n}»`)
const nPiezas = PIEZAS_CAMPANA.length // 17
const urlVivo = () => window.location.href.split('#')[0] + '#/app/vivo'
const diaDecision = HITOS.find((h) => h.id === 'decision')!.fecha
const fasePrep = FASES.find((f) => f.id === 'prep')!
const faseAnalisis = FASES.find((f) => f.id === 'analisis')!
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

  /* Benchmark 1/3 · las navieras, agrupadas por lo que tienen hoy */
  {
    id: 'benchmark',
    titulo: 'Benchmark: serían los primeros',
    tema: 'clara',
    pasos: GRUPOS_NAVIERAS.length + 1,
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Benchmark · 1 de 3 · {nNavieras} navieras</Rotulo>
        <h2 className="pr-h2" style={{ fontSize: 64 }}>
          Serían <em>los primeros</em> en el mar
        </h2>
        <div className="pr-bm-navieras">
          {GRUPOS_NAVIERAS.map((g, i) => (
            <Revela key={g.t} ver={paso >= i + 1}>
              <div className={`grupo g-${i}`}>
                <h3>
                  {g.t} <span className="n">{g.ids.length}</span>
                </h3>
                <p className="d">{g.d}</p>
                <div className="chips">
                  {g.ids.map((id) => (
                    <span key={id} className={id === 'fred-olsen-express' ? 'chip fo' : id === 'balearia-canarias-armas' ? 'chip rival' : 'chip'}>
                      {naviera(id)}
                    </span>
                  ))}
                </div>
              </div>
            </Revela>
          ))}
        </div>
        <Revela ver={paso >= GRUPOS_NAVIERAS.length + 1} className="pr-bm-conclusion">
          <b>0 de {nNavieras}</b> dejan pedir desde el móvil durante la travesía y recoger sin cola. Baleària Canarias, en la misma ruta, invierte{' '}
          <b>45 M€</b> en digitalizarse.
        </Revela>
        <Pie>
          <Mas to="/benchmark">Evidencia › Benchmark</Mas>
        </Pie>
      </div>
    ),
  },

  /* Benchmark 2/3 · en otras industrias ya funciona (cifras de los proveedores) */
  {
    id: 'benchmark-casos',
    titulo: 'Benchmark: en otras industrias ya funciona',
    tema: 'clara',
    pasos: CASOS_BENCHMARK.length + 1,
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Benchmark · 2 de 3 · fuera del mar</Rotulo>
        <h2 className="pr-h2" style={{ fontSize: 64 }}>
          En otras industrias <em>ya funciona</em>
        </h2>
        <div className="pr-ideas pr-bm-casos">
          {CASOS_BENCHMARK.map((c, i) => (
            <Revela key={c.quien} ver={paso >= i + 1}>
              <div className={`pr-tarjeta pr-idea ${c.franja}`}>
                <div className="sub">{c.sector}</div>
                <h3>{c.quien}</h3>
                <div className="cifra">
                  +{c.cifra}
                  <small> %</small>
                </div>
                <p className="l">{c.que}</p>
                <p className="como">
                  <b>Cómo:</b> {c.como}
                </p>
              </div>
            </Revela>
          ))}
        </div>
        <Revela ver={paso >= CASOS_BENCHMARK.length + 1} className="pr-bm-conclusion">
          Son datos de los propios proveedores, sin línea base. <b>No los prometemos:</b> el piloto medirá los nuestros.
        </Revela>
        <Pie>
          <Mas to="/benchmark">Evidencia › Benchmark</Mas>
        </Pie>
      </div>
    ),
  },

  /* Benchmark 3/3 · se sabe cómo hacerlo: referentes por sector y las 3 claves que tomamos */
  {
    id: 'benchmark-claves',
    titulo: 'Benchmark: se sabe cómo hacerlo',
    tema: 'clara',
    pasos: CLAVES_BENCHMARK.length,
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Benchmark · 3 de 3 · {nReferentes} referentes</Rotulo>
        <h2 className="pr-h2" style={{ fontSize: 64 }}>
          Se sabe cómo hacerlo: <em>tomamos lo que funciona</em>
        </h2>
        <div className="pr-bm-claves">
          <div className="sectores">
            {SECTORES_REFERENTES.map((g) => (
              <div key={g.t} className="sector">
                <h4>
                  {g.t} <span>{g.nombres.length}</span>
                </h4>
                <p>
                  {g.nombres.map((n) => (
                    <span key={n} className={CLAVES_BENCHMARK.some((c, i) => paso === i + 1 && c.de.includes(n)) ? 'on' : undefined}>
                      {n}
                    </span>
                  ))}
                </p>
              </div>
            ))}
          </div>
          <div className="claves">
            {CLAVES_BENCHMARK.map((c, i) => (
              <Revela key={c.t} ver={paso >= i + 1}>
                <div className={`pr-tarjeta clave${paso === i + 1 ? ' activa' : ''}`}>
                  <h3>{c.t}</h3>
                  <p>{c.d}</p>
                  <p className="de">{c.de.join(' · ')}</p>
                </div>
              </Revela>
            ))}
          </div>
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
