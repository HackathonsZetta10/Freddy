// Guion de la presentación FredOnBoard (Demo Day, 22-12-2026): 13 diapositivas con sus datos y notas del orador.
// Regla: todas las cifras salen de src/data/*.ts o de las páginas de la web. Lo que la web calcula en vivo (payback), no se fija aquí.
import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import AnuncioMovil from './AnuncioMovil'
import { totales, franjas, derivados, eur, num, pct } from '../data/bajamar'
import { benchmarkA, benchmarkB } from '../data/benchmarks'
import { PILOTO_DEFECTO } from '../data/costes'
import { FO_OFICIAL } from '../data/canarias'
import { PIEZAS_CAMPANA } from '../data/campana'
import { EQUIPO, REPO } from '../data/equipo'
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
}

/* ------------------------------------------------------------------ cifras (todas del repo) */
const pesoManana = franjas[0].facturacion / totales.facturacion
const nNavieras = benchmarkA.empresas.length
const nReferentes = benchmarkB.empresas.length
const nPiezas = PIEZAS_CAMPANA.length
const urlVivo = () => window.location.href.split('#')[0] + '#/app/vivo'
const diaDecision = HITOS.find((h) => h.id === 'decision')!.fecha

/* ------------------------------------------------------------------ piezas */
const EASE = [0.22, 1, 0.36, 1] as const

/** Bloque que aparece en un clic (paso). Ocupa su sitio aunque esté oculto, para que nada salte. */
function Revela({ ver, children, className, retardo = 0 }: { ver: boolean; children: ReactNode; className?: string; retardo?: number }) {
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
function Entra({ i = 0, children, className }: { i?: number; children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.25 + i * 0.12 }}>
      {children}
    </motion.div>
  )
}

const Rotulo = ({ children }: { children: ReactNode }) => <div className="pr-rotulo">{children}</div>

/** Enlace a la página de la web donde se amplía (se abre en otra pestaña para no perder la presentación). */
const Mas = ({ to, children }: { to: string; children: ReactNode }) => (
  <a href={`#${to}`} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
)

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

type Franja = 'amarilla' | 'navy' | 'naranja'
function Tarjeta({ franja = 'amarilla', sub, titulo, dato, children }: { franja?: Franja; sub?: string; titulo: ReactNode; dato?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`pr-tarjeta${franja === 'navy' ? ' f-navy' : franja === 'naranja' ? ' f-naranja' : ''}`}>
      {sub && <div className="sub">{sub}</div>}
      {dato && <div className="dato">{dato}</div>}
      <h3>{titulo}</h3>
      {children}
    </div>
  )
}

/** Diapositiva 12: calendario del piloto (meses que cubre, de lunes a domingo), con leyenda de fases e hitos. Fechas en calendarioPiloto.ts. */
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

/** Plantilla de las diapositivas 7–11: la pregunta del perfil y, en un clic, la respuesta con FredOnBoard. */
function Perfil({ perfil, pregunta, paso, children, fuente }: { perfil: string; pregunta: string; paso: number; children: ReactNode; fuente: ReactNode }) {
  return (
    <div className="pr-slide">
      <Rotulo>Para {perfil}</Rotulo>
      <div className="pr-pregunta">
        <div className="et">Tu pregunta</div>
        <q>{pregunta}</q>
      </div>
      <Revela ver={paso >= 1} className="pr-respuesta">
        <span className="pr-pastilla">Con FredOnBoard</span>
        {children}
      </Revela>
      <p className="pr-fuente">{fuente}</p>
    </div>
  )
}

/* ------------------------------------------------------------------ guion */
export const DIAPOSITIVAS: Diapositiva[] = [
  /* 1 · Gancho */
  {
    id: 'gancho',
    titulo: 'Gancho',
    tema: 'oscura',
    pasos: 1,
    tiempo: '0:00–0:40',
    notas: [
      'GANCHO. Empezad en silencio. Tres segundos con la pregunta en pantalla, mirando a la sala. No la leáis todavía.',
      '«¿Cuántos de vosotros habéis hecho cola en la cafetería del Bajamar?» (clic) «Levantad la mano. Sin miedo.»',
      'Si alguien la levanta: «¿Y cuánto tardasteis? … Guardad ese recuerdo: dentro de catorce minutos vais a pedir sin levantaros de esta silla.»',
      'Si nadie la levanta: «Nadie. Normal: la mayoría de los pasajeros ni lo intenta. Ahora veremos cuántos.»',
      '«Tened el móvil a mano. Lo vais a necesitar.» Pasad a la siguiente sin pausa.',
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

  /* 2 · Anuncio en el móvil */
  {
    id: 'anuncio',
    titulo: 'Anuncio en el móvil',
    tema: 'oscura',
    pasos: 0,
    tiempo: '0:40–1:30',
    notas: [
      'ANUNCIO. Dejad que corra (unos 40 segundos). No habléis encima hasta el zoom out final.',
      'Cuando termine, una sola frase: «Esto es lo que vería Carmen en su móvil, de Santa Cruz a Agaete. Durante el próximo cuarto de hora, todos vosotros sois Carmen.»',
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

  /* 3 · Os presentamos FredOnBoard */
  {
    id: 'presentamos',
    titulo: 'Os presentamos FredOnBoard',
    tema: 'clara',
    pasos: 0,
    tiempo: '1:30–2:30',
    notas: [
      'PRESENTACIÓN. Una frase, despacio: «FredOnBoard es el compañero de viaje digital de Fred. Olsen Express, dentro de On Board Club.»',
      '«No es otra app que descargar: vive donde ya está el pasajero, en el wifi y en On Board Club.»',
      'Señalad la línea del reto y leedla despacio: «Vosotros lo dijisteis así: comprar más, esperar menos, sin añadir personal.» Pausa. «Ese es el criterio con el que queremos que nos juzguéis hoy.»',
      'Señalad las tarjetas de izquierda a derecha: «Tres perfiles, un mismo pedido. Carmen en el móvil, la barra en una tablet y el manager en su panel. Lo que pide Carmen lo ven los otros dos al instante.»',
      'Remate: «Comprar más, esperar menos, sin añadir personal. Esa frase la vais a oír varias veces hoy, y al final os pediremos que la comprobéis vosotros.»',
      'Si os preguntan por la fuente: es el resumen del reto que publicó la prensa el 31 de octubre (PortalCruceros).',
    ],
    contenido: () => (
      <div className="pr-slide">
        <Logos claro />
        <Rotulo>Os presentamos</Rotulo>
        <h2 className="pr-h2" style={{ maxWidth: 1380 }}>
          FredOnBoard: el compañero de viaje digital, <em>dentro de On Board Club</em>
        </h2>
        <div className="pr-reto">
          <span className="pr-pastilla navy">El reto</span>
          <q>Comprar más, esperar menos, sin añadir personal</q>
        </div>
        <p className="pr-lead" style={{ marginTop: 14 }}>
          Nuestra respuesta: pedir sin levantarse y recoger en barra sin colas.
        </p>
        <div className="pr-tarjetas" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', marginTop: 36 }}>
          <Entra i={0}>
            <Tarjeta sub="Móvil · web sin instalar" titulo="Pasajero">
              <p>Pre-pedido, carta con stock en vivo y producto canario, franjas de recogida, pago sin papel y aviso «listo» con QR. En ES, EN y DE.</p>
            </Tarjeta>
          </Entra>
          <Entra i={1}>
            <Tarjeta franja="navy" sub="Tablet de cafetería" titulo="Barra">
              <p>Pedidos por franja (Recibido → Preparando → Listo), pausa de pedidos, agotados en un toque y entrega con QR.</p>
            </Tarjeta>
          </Entra>
          <Entra i={2}>
            <Tarjeta franja="naranja" sub="Escritorio" titulo="Manager">
              <p>Panel del buque en vivo, alertas de saturación, carta y precios, reglas de capacidad y analítica del piloto frente a la línea base.</p>
            </Tarjeta>
          </Entra>
        </div>
        <p className="pr-fuente">
          El reto: resumen de lo que pedía Fred. Olsen Express, según PortalCruceros (31-10-2026), portalcruceros.cl/fred-olsen-express-se-suma-a-iniciativa-talento-canario. Más en{' '}
          <Mas to="/prototipo">Producto › Prototipo</Mas>
        </p>
      </div>
    ),
  },

  /* 4 · Contexto: el problema */
  {
    id: 'problema',
    titulo: 'El problema',
    tema: 'oscura',
    pasos: 3,
    tiempo: '2:30–3:30',
    notas: [
      'CONTEXTO. «Primero, el barco tal como es hoy. Son datos oficiales del reto, de enero a abril.»',
      `(clic) «${eur(totales.facturacion)} en cuatro meses en la cafetería del Bajamar.» (clic) «Y el ${pct(pesoManana)} de eso se concentra en la mañana, justo cuando el barco suelta amarras.»`,
      `(clic) «Pero lo que más nos llamó la atención es esto: con ${eur(totales.consumoPorPasajero, 2)} por pasajero y un ticket medio de ${eur(totales.ticketMedio, 2)}, solo compra algo ≈ ${pct(derivados.tasaCompra)} de los pasajeros.»`,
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
        <p className="pr-fuente">
          Fuente: Informe de ventas Bajamar Express, ene–abr 2026 (datos del reto). % que compra: cálculo propio, {eur(totales.consumoPorPasajero, 2)} por pasajero ÷{' '}
          {eur(totales.ticketMedio, 2)} de ticket medio. Más en <Mas to="/datos">Evidencia › Datos Bajamar</Mas>
        </p>
      </div>
    ),
  },

  /* 5 · Lo que aprendimos del benchmark */
  {
    id: 'benchmark',
    titulo: 'Lo que aprendimos del benchmark',
    tema: 'clara',
    pasos: 3,
    tiempo: '3:30–4:50',
    notas: [
      `BENCHMARK. «Antes de diseñar nada, miramos fuera: ${nNavieras} navieras y ${nReferentes} referentes de Click & Collect, de trenes y aviones a estadios y comida rápida.»`,
      `Interacción: «¿Cuántas de esas ${nNavieras} navieras creéis que dejan pedir comida desde el asiento con el móvil?» Esperad dos o tres respuestas. «Ninguna verificada. Cero.»`,
      '(clic) Qué funciona: «El mayor aumento publicado llega cuando el pedido va conectado a la caja y al stock. Y las franjas con cierre anticipado son el antídoto contra el pico.»',
      '(clic) Qué no copiar: «Starbucks lo aprendió por las malas: pedido móvil sin límites = colas para todos. Y las navieras de crucero que prometieron llevar el pedido a cualquier punto del barco lo tuvieron que recortar por falta de personal.»',
      '(clic) Cómo se traslada: «Por eso FredOnBoard es una web sin instalar, con un servidor a bordo que funciona sin internet, recogida en barra con QR y la barra de siempre intacta.»',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>Lo que aprendimos del benchmark</Rotulo>
        <div className="pr-bench-cifras">
          <div>
            <div className="n">{nNavieras}</div>
            <div className="t">navieras de Canarias, España y Europa</div>
          </div>
          <div className="mas">+</div>
          <div>
            <div className="n">{nReferentes}</div>
            <div className="t">referentes de Click &amp; Collect: trenes, aviones, cruceros, estadios, retail…</div>
          </div>
          <div style={{ marginLeft: 'auto' }}>
            <div className="n" style={{ color: 'var(--pr-naranja)' }}>0 / {nNavieras}</div>
            <div className="t">navieras con pedido móvil a bordo verificado</div>
          </div>
        </div>
        <div className="pr-tarjetas pr-lecciones">
          <Revela ver={paso >= 1}>
            <Tarjeta sub="1 · Qué funciona" titulo="Pedido conectado a la caja">
              <p>El mayor aumento publicado (+42 % de ticket medio, Iberia Express + Immfly, dato del proveedor) llega con el pedido unido al TPV y al stock.</p>
              <p>Franjas y cierre anticipado contra el pico: OUIGO cierra 20 min antes de llegar.</p>
            </Tarjeta>
          </Revela>
          <Revela ver={paso >= 2}>
            <Tarjeta franja="naranja" sub="2 · Qué no copiar" titulo="Crecer sin límites">
              <p>Starbucks muestra que el pedido móvil sin tope degrada la experiencia de todos.</p>
              <p>Ni cancelar el pedido entero por un agotado (OUIGO), ni repartir por todo el buque: Princess, Royal Caribbean y Carnival lo recortaron por falta de personal.</p>
            </Tarjeta>
          </Revela>
          <Revela ver={paso >= 3}>
            <Tarjeta franja="navy" sub="3 · Cómo se traslada" titulo="Al Bajamar Express">
              <p>Web sin instalar desde el QR de la mesa: la app actual de Fred. Olsen tiene 2,0/5.</p>
              <p>Servidor a bordo que funciona sin internet, recogida en barra con QR y la barra de siempre intacta.</p>
            </Tarjeta>
          </Revela>
        </div>
        <p className="pr-fuente">
          Benchmark A (navieras) y B (Click &amp; Collect), fuentes públicas de octubre de 2026; las cifras de proveedores se indican como tales. Más en{' '}
          <Mas to="/benchmark">Evidencia › Benchmark</Mas> y <Mas to="/retos">Del benchmark a la solución</Mas>
        </p>
      </div>
    ),
  },

  /* 6 · Giro a la cuarta pared */
  {
    id: 'giro',
    titulo: 'Giro: os hablamos a vosotros',
    tema: 'oscura',
    pasos: 1,
    tiempo: '4:50–5:30',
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
            {[
              ['Director de líneas', 'Ticket medio, embarque sin retrasos y escala a la flota', 'amarilla'],
              ['Directora de personas', 'El día a día de la tripulación y la formación', 'navy'],
              ['Servicios a bordo', 'TPV, stock y cuadre de caja, sin sistema paralelo', 'naranja'],
              ['Marketing', 'Vuestra app, Fred. Olsen Plus y datos de cliente', 'amarilla'],
              ['Equipo de selección', 'Qué aportaría cada uno de nosotros', 'navy'],
            ].map(([t, d, f], i) => (
              <Tarjeta key={t} franja={f as Franja} sub={String(i + 1).padStart(2, '0')} titulo={t}>
                <p>{d}</p>
              </Tarjeta>
            ))}
          </div>
          <p className="pr-honesta">Lo que imaginamos que os preguntaréis. Si no acertamos, corregidnos.</p>
        </Revela>
      </div>
    ),
  },

  /* 7 · Director de líneas */
  {
    id: 'lineas',
    titulo: 'Para el director de líneas',
    tema: 'clara',
    pasos: 1,
    tiempo: '5:30–7:00',
    notas: [
      'DIRECTOR DE LÍNEAS. Hablad mirándole a él.',
      `Interacción pactada: «Hoy el ticket medio del Bajamar es de ${eur(totales.ticketMedio, 2)} y el gasto por pasajero, ${eur(totales.consumoPorPasajero, 2)}. ¿Cuánto tendría que subir para que os interesara? No respondáis: ahora lo vemos.»`,
      '(clic) «No os vamos a dar una cifra de diapositiva. El simulador de la web calcula en vivo el ticket y el gasto por pasajero con las ventas reales del Bajamar: cambiad la adopción o la subida del ticket y lo veis vosotros. El piloto lo mide de verdad contra el Bañaderos.»',
      '«¿Y el embarque? No se toca. Se puede pedir antes de embarcar y a bordo, por franjas de 5 minutos, y los pedidos se cierran unos 20 minutos antes de atracar. Nada queda pendiente al desembarcar y la rotación del barco no cambia.»',
      `«Y escala: después del piloto va por oleadas de buques, primero el Bañaderos y el resto de alta velocidad. La inversión del piloto está en la web, partida a partida: ${eur(PILOTO_DEFECTO.implantacion)} una vez y unos ${eur(PILOTO_DEFECTO.plataforma)} al mes; la licencia de Ágora, pendiente de presupuesto.»`,
      'Remate (solo de palabra, sin cuotas en pantalla): «Desde mayo tenéis competencia en Tenerife–Gran Canaria. En el benchmark no hemos encontrado ninguna naviera con pedido móvil a bordo verificado: sería un diferencial de experiencia que hoy no tiene nadie en la ruta.»',
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="el director de líneas"
        pregunta="¿Cuánto sube el ticket medio en 80 minutos y qué le pasa al embarque?"
        paso={paso}
        fuente={
          <>
            Ticket y gasto por pasajero: Informe de ventas Bajamar Express, ene–abr 2026 (datos del reto). Flota: 8 buques de alta velocidad (prensa, nov. 2026); 4 M de pasajeros en
            2025 (fredolsen.es). Más en <Mas to="/simulador">Evidencia › Simulador</Mas> y <Mas to="/implementacion?s=hoja-de-ruta">Negocio › Plan de implementación › Hoja de ruta</Mas>
          </>
        }
      >
        <div className="pr-tarjetas" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <Tarjeta titulo="Ticket y gasto, en vivo" dato={eur(totales.ticketMedio, 2)}>
            <p>
              de ticket medio y {eur(totales.consumoPorPasajero, 2)} por pasajero hoy. El simulador recalcula los dos con vuestras ventas; el piloto los mide contra el control.
            </p>
          </Tarjeta>
          <Tarjeta franja="navy" titulo="El embarque, intacto" dato="0 cambios">
            <p>Pedido antes de embarcar o a bordo, franjas de 5 min y recogida en barra con QR. Cierre ~20 min antes de atracar: la rotación no cambia.</p>
          </Tarjeta>
          <Tarjeta franja="naranja" titulo="Escala a la flota" dato="Por oleadas">
            <p>Tras el piloto, Bañaderos y resto de alta velocidad; luego ferry y miniferris. Flota: 8 buques rápidos y 4 M de pasajeros en 2025.</p>
          </Tarjeta>
        </div>
      </Perfil>
    ),
  },

  /* 8 · Directora de personas */
  {
    id: 'personas',
    titulo: 'Para la directora de personas',
    tema: 'oscura',
    pasos: 1,
    tiempo: '7:00–8:20',
    notas: [
      'DIRECTORA DE PERSONAS. Cambiad de orador si lo tenéis pactado; mirad a la directora.',
      'Interacción pactada: «Si mañana le dijerais a la tripulación del Bajamar "llega una app", ¿qué cara pondrían?» Dejad que conteste o que sonría. «Exacto. Por eso empezamos por ellos.»',
      '(clic) «Lo primero: no cambia ninguna función. El camarero sigue preparando y atendiendo como hoy. Lo único que cambia es por dónde entra el pedido: además de la barra, llega a la tablet, ordenado por franjas. No es más trabajo: es trabajo ordenado antes del pico.»',
      '«La formación es una sesión de 30 minutos por turno, con un móvil de prueba, y una chuleta de una página en la barra. Como es por turno, se repite para quien se incorpora en temporada.»',
      '«Y la carga se mide, no se supone: es la hipótesis H4 del piloto. Encuesta semanal, cero horas extra y ningún tripulante añadido. Si la carga sube, se ajustan los topes de franja antes que pedir más personal; si salta el umbral, se para.»',
      'Remate, mirando a la directora: «Cualquier cambio de funciones lo hablaríamos con la representación de los trabajadores desde el primer día, como marca vuestro convenio.» Queremos que la tripulación lo vea como un apoyo, no como un control.',
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="la directora de personas"
        pregunta="¿Qué cambia en el día a día de la tripulación y cuánta formación necesita?"
        paso={paso}
        fuente={
          <>
            Más en <Mas to="/comunicacion?s=tripulacion">Lanzamiento › Plan de comunicación › Comunicación interna y formación</Mas> y{' '}
            <Mas to="/piloto">Negocio › Piloto (hipótesis H4)</Mas>
          </>
        }
      >
        <div className="pr-tarjetas" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <Tarjeta titulo="Mismas funciones" dato="Otro canal">
            <p>El camarero sigue preparando y atendiendo. Solo cambia por dónde entra el pedido: la tablet de barra, ordenado por franjas.</p>
          </Tarjeta>
          <Tarjeta franja="navy" titulo="Formación corta" dato="30 min">
            <p>por turno: qué es, el pedido paso a paso con un móvil de prueba, recogida con QR y franjas. Más una chuleta de una página.</p>
          </Tarjeta>
          <Tarjeta franja="naranja" titulo="Carga medida en el piloto" dato="H4">
            <p>Carga percibida ≤ 3 sobre 5, 0 horas extra y ningún tripulante añadido. Encuesta semanal; si se supera, se para.</p>
          </Tarjeta>
        </div>
      </Perfil>
    ),
  },

  /* 9 · Servicios a bordo */
  {
    id: 'servicios',
    titulo: 'Para servicios a bordo',
    tema: 'clara',
    pasos: 1,
    tiempo: '8:20–9:40',
    notas: [
      'SERVICIOS A BORDO. Mirad al equipo de servicios a bordo.',
      'Interacción pactada: «¿Quién de servicios a bordo ha cuadrado una caja después del pico de desayunos?» Esperad manos. «Pues esto no os añade una caja más que cuadrar.»',
      '(clic) «Sin sistema paralelo: Ágora sigue mandando. FredOnBoard lee de vuestra caja la carta, los precios y el stock, y escribe cada pedido como una venta más, con su método de pago.»',
      '«Por lo que habéis publicado, estáis migrando a un nuevo programa de compras y ventas. Si el día de mañana la caja es otra, o IT prefiere vuestra plataforma corporativa, cambia el conector, no el servicio ni la barra.»',
      '«¿Se acaba algo? El stock se lee en vivo y la barra marca un agotado en un toque. El producto se oculta antes de llegar a cero, para dejar margen a la venta presencial.»',
      `Remate: «¿Y quién cuadra? Nadie a mano: cada día se cruza con el cierre Z y las diferencias salen marcadas en el panel. Y si cae Starlink, el barco sigue pidiendo, porque el servidor va a bordo.» Si sobra tiempo: la mañana es el ${pct(pesoManana)} de la facturación y el piloto empieza justo ahí.`,
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="servicios a bordo"
        pregunta="¿Cómo se conecta con nuestro TPV y el stock, y quién cuadra la caja?"
        paso={paso}
        fuente={
          <>
            Más en <Mas to="/stack?s=agora">Producto › Stack › Cómo nos integramos con Ágora</Mas> y <Mas to="/stack?s=flujo-agora">› Qué datos viajan</Mas>
          </>
        }
      >
        <div className="pr-tarjetas" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <Tarjeta titulo="Entra en vuestra caja" dato="Ágora manda">
            <p>Sin sistema paralelo: lee carta, precios y stock, y escribe cada pedido como una venta con su método de pago. Si cambia la caja, cambia el conector.</p>
          </Tarjeta>
          <Tarjeta franja="navy" titulo="Stock en vivo" dato="1 toque">
            <p>para marcar un agotado. El producto se oculta en un umbral bajo, no en cero; si falla tras pagar, se sustituye o se devuelve esa línea.</p>
          </Tarjeta>
          <Tarjeta franja="naranja" titulo="La caja cuadra" dato="Cierre Z">
            <p>Conciliación diaria con el cierre Z de Ágora; las diferencias se marcan en el panel. Servidor a bordo: sin Starlink, todo sigue.</p>
          </Tarjeta>
        </div>
      </Perfil>
    ),
  },

  /* 10 · Marketing */
  {
    id: 'marketing',
    titulo: 'Para marketing',
    tema: 'oscura',
    pasos: 1,
    tiempo: '9:40–11:00',
    notas: [
      'MARKETING. Mirad al perfil de marketing.',
      `Interacción pactada: «¿Cuántos de vosotros sois socios de Fred. Olsen Plus? Levantad la mano.» «Fred. Olsen Plus tiene ${num(FO_OFICIAL.sociosPlus)} socios. A todos queremos llegar sin pedirles que instalen nada.»`,
      '(clic) «No es otra app. En el piloto se abre desde el portal wifi de On Board Club y el QR de la mesa, como una función más, junto a las películas y el wifi. Y al escalar, vive como un módulo dentro de On Board Club y de vuestra app.»',
      '«Con Fred. Olsen Plus: el socio se identifica si quiere y suma Plus Points con su pedido. Los puntos los calcula vuestro sistema, no el nuestro: no creamos un programa paralelo.»',
      '«¿Qué datos os da? Adopción, conversión a pedido, ticket medio y venta por pasajero, por franja y por salida. Con lo mínimo en datos personales: en el piloto, solo el localizador, sin cuenta y con datos en la UE.»',
      `Señalad el mupi: «Es una de las ${nPiezas} piezas de campaña que ya están diseñadas.» Cuidado al hablar: On Board Club es el wifi y el entretenimiento a bordo; la fidelización es Fred. Olsen Plus. No los mezcléis.`,
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="marketing"
        pregunta="¿Vive en nuestra app y en Fred. Olsen Plus? ¿Qué datos nos da?"
        paso={paso}
        fuente={
          <>
            Socios Plus: datos oficiales de la presentación del reto. Fases: plan de implementación (Fase 2, Plus; Fase 3, On Board Club y app). Más en{' '}
            <Mas to="/implementacion?s=hoja-de-ruta">Negocio › Plan de implementación › Hoja de ruta</Mas> y <Mas to="/comunicacion?s=kpis">Lanzamiento › Plan de comunicación › KPIs</Mas>
          </>
        }
      >
        <div className="pr-mkt">
          <div className="pr-tarjetas" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 24 }}>
            <Tarjeta titulo="En lo vuestro, no aparte" dato="0 descargas">
              <p>Piloto: desde el portal wifi de On Board Club y el QR de la mesa. Al escalar: módulo de On Board Club y de vuestra app.</p>
            </Tarjeta>
            <Tarjeta franja="navy" titulo="Con Fred. Olsen Plus" dato={num(FO_OFICIAL.sociosPlus)}>
              <p>socios. Identificación opcional y Plus Points en el pedido, calculados por vuestro sistema: nada paralelo.</p>
            </Tarjeta>
            <Tarjeta franja="naranja" titulo="Datos que os quedáis" dato="KPIs">
              <p>Adopción, conversión, ticket medio y venta por pasajero, por franja. En el piloto, solo el localizador.</p>
            </Tarjeta>
          </div>
          <figure>
            <img src="campana/A3-mupi-v1.webp" alt="Mupi de la campaña de lanzamiento de FredOnBoard en la terminal" />
            <figcaption style={{ color: 'rgba(255,255,255,.7)' }}>Mupi en la terminal · 1 de {nPiezas} piezas</figcaption>
          </figure>
        </div>
      </Perfil>
    ),
  },

  /* 11 · Equipo de selección */
  {
    id: 'seleccion',
    titulo: 'Para el equipo de selección',
    tema: 'clara',
    pasos: 1,
    tiempo: '11:00–12:10',
    notas: [
      'EQUIPO DE SELECCIÓN. Aquí no evalúan solo la solución: os evalúan a vosotros. Habla cada miembro presente, una frase cada uno.',
      '«No os vamos a contar adjetivos. Cada uno os va a decir en una frase qué ha hecho… y dentro de tres minutos lo vais a usar vosotros.»',
      '(clic) Guion, una frase por persona (rol + qué hizo en FredOnBoard + vínculo con Canarias). Esther: «Soy Esther, data & AI engineer y project manager; he coordinado el equipo y la parte de datos e IA, y soy de Tenerife.» Enrique Ghijs: «Soy Enrique, desarrollador fullstack y antropólogo; [lo que hiciste en el proyecto], desde Canarias.» Enrique Gómez y Raúl: «Soy [nombre], estudiante de Ingeniería Informática en La Laguna; [lo que hiciste en el proyecto].»',
      'Recomendación: preparad y ensayad esa frase antes del día. Que sea concreta (una pieza, una decisión, un problema resuelto), no un adjetivo. Si dudáis, apoyaos en las pastillas de abajo: son lo que hemos construido entre todos.',
      'Remate: «Talento canario que se queda en Canarias.» Si encaja con naturalidad: «Fred. Olsen ya incorporó a su plantilla a un participante de este programa. Nos encantaría ser los siguientes.» Y cerrad: «Todo lo que habéis visto hoy está en la web, con sus fuentes; y el código, en GitHub.»',
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="el equipo de selección"
        pregunta="¿Qué aportaría cada uno de vosotros a Fred. Olsen?"
        paso={paso}
        fuente={
          <>
            Más en <Mas to="/?s=equipo">Inicio › Equipo</Mas> · Código: {REPO.replace('https://', '')}
          </>
        }
      >
        <div className="pr-tarjetas pr-equipo" style={{ gap: 22 }}>
          {EQUIPO.map((m, i) => (
            <Tarjeta key={m.nombre} franja={(['amarilla', 'navy', 'naranja', 'amarilla'] as Franja[])[i % 4]} titulo={m.nombre}>
              <p className="rol">{m.rol}</p>
              <p>{m.detalle}</p>
            </Tarjeta>
          ))}
        </div>
        <div className="pr-construido">
          <span>
            <b>Prototipo funcional</b> de 3 perfiles
          </span>
          <span>
            <b>Benchmark</b> de {nNavieras} navieras y {nReferentes} referentes
          </span>
          <span>
            <b>Plan de implementación</b> con costes y riesgos
          </span>
          <span>
            <b>Piloto</b> de 6 semanas con grupo de control
          </span>
          <span>
            <b>Plan de comunicación</b> y {nPiezas} piezas de campaña
          </span>
          <span>
            <b>Versión abierta</b> desplegada para hoy
          </span>
        </div>
        <p className="pr-talento">
          Talento canario <em>que se queda en Canarias</em>
        </p>
      </Perfil>
    ),
  },

  /* 12 · El piloto */
  {
    id: 'piloto',
    titulo: 'El piloto',
    tema: 'clara',
    pasos: 2,
    tiempo: '12:10–13:40',
    notas: [
      'PILOTO. «No os pedimos que nos creáis. Os pedimos seis semanas.»',
      `«Bajamar Express, una cafetería y la franja de mañana. Una semana 0 de preparación, dos de línea base sin servicio y cuatro con servicio. Y un grupo de control: el Bañaderos Express.» Señalad el calendario: «Si empezamos el ${fechaLarga(inicio)}, el ${fechaLarga(diaDecision)} tenéis datos para decidir.»`,
      '(clic) «Cuatro hipótesis, las del reto, cada una con su umbral de éxito y de parada escritos antes de empezar.» Leed solo los titulares; los umbrales están en pantalla.',
      `Interacción pactada: «¿Qué número tendríais que ver el ${fechaLarga(diaDecision)} para decir que sí? Apuntadlo. Comparadlo luego con lo que pone en la web.»`,
      '(clic) «En la semana 6 hay tres salidas: escalar, ajustar y repetir una vez, o parar. Y los criterios de parada se pueden activar cualquier semana.»',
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
            <Tarjeta sub="H1 · Adopción" titulo="Pasajeros que piden por móvil">
              <p>Éxito: ≥ 5 % en las semanas 5–6. Parada: menos de 2 % en la semana 4.</p>
            </Tarjeta>
            <Tarjeta franja="navy" sub="H2 · Sin nuevas colas" titulo="Espera en barra">
              <p>La espera presencial no empeora más de un 10 % y la recogida es ≤ 2 min desde «listo».</p>
            </Tarjeta>
            <Tarjeta franja="naranja" sub="H3 · Más ventas" titulo="Venta por pasajero">
              <p>
                +5 % o más sobre el control (objetivo +10 %: {eur(totales.consumoPorPasajero * 1.1, 2)} frente a {eur(totales.consumoPorPasajero, 2)}).
              </p>
            </Tarjeta>
            <Tarjeta sub="H4 · Misma dotación" titulo="Carga de la tripulación">
              <p>Carga percibida ≤ 3,0 sobre 5, 0 horas extra y ningún tripulante añadido.</p>
            </Tarjeta>
          </div>
        </Revela>
        <Revela ver={paso >= 2} className="pr-decision">
          <span className="pr-pastilla navy">Semana 6 · {fechaCorta(diaDecision)}</span>
          <span className="op go">
            <b>Escalar</b>si se cumplen los umbrales
          </span>
          <span className="op adj">
            <b>Ajustar y repetir</b>una sola vez, 2–4 semanas
          </span>
          <span className="op stop">
            <b>Parar</b>si salta un umbral de parada
          </span>
        </Revela>
        <p className="pr-fuente pr-cal-pie">
          Supuesto: arranque el {fechaCompleta(inicio)}. Fechas orientativas, sujetas a la agenda de Fred. Olsen y de los proveedores.
          <br />
          Más en <Mas to="/piloto">Negocio › Piloto (PoC)</Mas>: hipótesis, KPIs, umbrales y criterios de decisión
        </p>
      </div>
    ),
  },

  /* 13 · Llamada a la acción → Demo Day */
  {
    id: 'demoday',
    titulo: 'Llamada a la acción · Demo Day',
    tema: 'oscura',
    pasos: 2,
    tiempo: '13:40–15:00',
    notas: [
      'LLAMADA A LA ACCIÓN. «Todo lo que os hemos contado ya no es una idea: está desplegado. Una versión sencilla y abierta.»',
      'Leed la promesa despacio, cerrando el hilo de la diapositiva 3: «Os lo prometimos: comprar más, esperar menos, sin añadir personal. Ahora probadlo.»',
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
