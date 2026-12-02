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
      'Señalad las tarjetas de izquierda a derecha: «Tres perfiles, un mismo pedido. Carmen en el móvil, la barra en una tablet y el manager en su panel. Lo que pide Carmen lo ven los otros dos al instante.»',
      'Remate: «Y sin aumentar la tripulación. Esa frase la vais a oír varias veces hoy, porque es la condición del reto.»',
    ],
    contenido: () => (
      <div className="pr-slide">
        <Logos claro />
        <Rotulo>Os presentamos</Rotulo>
        <h2 className="pr-h2" style={{ maxWidth: 1380 }}>
          FredOnBoard: el compañero de viaje digital, <em>dentro de On Board Club</em>
        </h2>
        <p className="pr-lead">Pedir sin levantarse, recoger en barra sin colas y sin aumentar la tripulación.</p>
        <div className="pr-tarjetas" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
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
          Más en <Mas to="/prototipo">Producto › Prototipo</Mas>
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
      '«Cada uno de vosotros ha entrado aquí con una pregunta. Vamos a contestarlas una a una, con datos. Si no la contestamos, nos la hacéis en el Demo Day.»',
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
              ['Director de líneas', 'Coste, retorno y riesgo para la operación', 'amarilla'],
              ['Directora de personas', 'Carga de trabajo, formación y puestos', 'navy'],
              ['Servicios a bordo', 'Picos, stock, cobro y caja', 'naranja'],
              ['Marketing', 'Marca, On Board Club y cliente', 'amarilla'],
              ['Equipo de selección', 'Quiénes somos y qué sabemos hacer', 'navy'],
            ].map(([t, d, f], i) => (
              <Tarjeta key={t} franja={f as Franja} sub={String(i + 1).padStart(2, '0')} titulo={t}>
                <p>{d}</p>
              </Tarjeta>
            ))}
          </div>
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
      'Interacción pactada: «¿Cuánto os cuesta hoy una venta perdida por cola? No respondáis: ahora lo vemos.»',
      `(clic) «La implantación del piloto sale del desglose de costes de la web: ${eur(PILOTO_DEFECTO.implantacion)} una vez y unos ${eur(PILOTO_DEFECTO.plataforma)} al mes de plataforma. Son supuestos del equipo, partida a partida y con precios públicos; la licencia del módulo de Ágora está pendiente de presupuesto.»`,
      '«No os vamos a dar un payback de diapositiva. La herramienta de la web lo calcula en vivo con las ventas reales del Bajamar: cambiad la adopción, el ticket o el margen y lo veis vosotros.»',
      'Remate: «¿Y si sale mal? Si cae el wifi, la barra vende como hoy. Y los criterios de parada están escritos antes de empezar.»',
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="el director de líneas"
        pregunta="¿Cuánto cuesta, cuándo se recupera y qué riesgo tiene para la operación?"
        paso={paso}
        fuente={
          <>
            Importes: suma del desglose de costes por defecto (supuestos del equipo, con fuentes públicas). Más en{' '}
            <Mas to="/implementacion?s=modelo-de-negocio">Negocio › Plan de implementación › Modelo de negocio</Mas> y{' '}
            <Mas to="/implementacion?s=riesgos">› Riesgos y mitigaciones</Mas>
          </>
        }
      >
        <div className="pr-tarjetas" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <Tarjeta titulo="Inversión acotada" dato={eur(PILOTO_DEFECTO.implantacion)}>
            <p>de implantación del piloto, una vez, y ≈ {eur(PILOTO_DEFECTO.plataforma)}/mes de plataforma. Desglose editable partida a partida.</p>
          </Tarjeta>
          <Tarjeta franja="navy" titulo="Retorno con vuestros números" dato="En vivo">
            <p>Escenarios Prudente, Base y Optimista sobre las ventas reales. La herramienta calcula el payback al mover cada supuesto.</p>
          </Tarjeta>
          <Tarjeta franja="naranja" titulo="Riesgo operativo contenido" dato="Plan B">
            <p>Si cae el wifi, la barra vende como hoy. La barra de siempre no cambia. Criterios de parada fijados antes del piloto.</p>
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
      '(clic) «Cero tripulantes añadidos: es la hipótesis oficial del reto y es un KPI del piloto, con su criterio de parada.»',
      '«La formación es una sesión de 30 minutos por turno, con un móvil de prueba, y una chuleta de una página en la barra.»',
      'Remate: «Y nadie pierde su sitio: la barra de siempre sigue atendiendo igual. FredOnBoard suma un canal, no sustituye ninguno. Si la carga sube, se ajustan los topes antes que pedir más personal.»',
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="la directora de personas"
        pregunta="¿Más carga para la tripulación? ¿Cuánta formación? ¿Quita puestos?"
        paso={paso}
        fuente={
          <>
            Más en <Mas to="/comunicacion?s=tripulacion">Lanzamiento › Plan de comunicación › Comunicación interna y formación</Mas> y{' '}
            <Mas to="/piloto">Negocio › Piloto (hipótesis H4)</Mas>
          </>
        }
      >
        <div className="pr-tarjetas" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <Tarjeta titulo="Sin aumentar la dotación" dato="0">
            <p>tripulantes añadidos. KPI del piloto: carga percibida ≤ 3 sobre 5 y 0 horas extra atribuibles. Si se supera, se para.</p>
          </Tarjeta>
          <Tarjeta franja="navy" titulo="Formación corta" dato="30 min">
            <p>por turno: qué es, el pedido paso a paso con un móvil de prueba, recogida con QR y franjas, y dudas. Más una chuleta de una página.</p>
          </Tarjeta>
          <Tarjeta franja="naranja" titulo="Nadie pierde su sitio" dato="+1 canal">
            <p>La barra de siempre sigue igual: el servicio suma un canal, no sustituye ninguno. Escucha semanal a la tripulación.</p>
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
      'Interacción pactada: «¿Quién de servicios a bordo ha vivido el pico de desayunos justo al soltar amarras?» Esperad manos. «Ese pico es el que diseñamos primero.»',
      `(clic) «Franjas de 5 minutos con tope por cafetería, pedidos abiertos desde el embarque y cerrados unos 20 minutos antes de atracar. La mañana es el ${pct(pesoManana)} de la facturación: el piloto empieza justo ahí.»`,
      '«¿Se acaba algo? Agotado en un toque desde la tablet. El producto se oculta antes de llegar a cero.»',
      'Remate: «Y Ágora sigue mandando: cada pedido entra como una venta más y se cuadra con el cierre Z. Si cae Starlink, el barco sigue pidiendo, porque el servidor va a bordo.»',
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="servicios a bordo"
        pregunta="¿Qué pasa en el pico del embarque? ¿Y con el stock, el cobro y la caja?"
        paso={paso}
        fuente={
          <>
            Más en <Mas to="/stack">Producto › Stack y fiabilidad</Mas> y <Mas to="/retos">Evidencia › Del benchmark a la solución</Mas>
          </>
        }
      >
        <div className="pr-tarjetas" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <Tarjeta titulo="Picos con tope" dato="Franjas de 5 min">
            <p>Tope de pedidos por cafetería y botón «Pausar pedidos». Se pide desde el embarque y se cierra ~20 min antes de atracar.</p>
          </Tarjeta>
          <Tarjeta franja="navy" titulo="Stock sin sorpresas" dato="1 toque">
            <p>para marcar un agotado. El producto se oculta en un umbral bajo, no en cero; si falla tras pagar, se sustituye o se devuelve esa línea.</p>
          </Tarjeta>
          <Tarjeta franja="naranja" titulo="Ágora y sin conexión" dato="Ágora manda">
            <p>Cada pedido entra en la caja como una venta más y se concilia con el cierre Z. Servidor a bordo: sin Starlink, pedidos y barra siguen.</p>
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
      'Interacción pactada: «¿Cuántos abrís el email de confirmación de un viaje? Levantad la mano. ¿Y el WhatsApp del día antes?» «Por ahí entra FredOnBoard: no hace falta inventar un canal nuevo.»',
      '(clic) «Se comunica como una función más de On Board Club, junto a las películas, la carta y el wifi, nunca como una app aparte. Mensaje central: "Pide sin levantarte, recoge sin colas".»',
      `«Llega a los ${num(FO_OFICIAL.sociosPlus)} socios de Fred. Olsen Plus sin instalar nada. En el benchmark, el correo del día anterior de Corsica Linea se abre un 80 %: es el canal con más aperturas.»`,
      `Señalad el mupi: «Es una de las ${nPiezas} piezas de campaña que ya están diseñadas.» Remate: «Y cada pedido es un dato: qué, cuándo, en qué franja. Por primera vez sabréis qué quiere el pasajero antes de que llegue a la barra.»`,
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="marketing"
        pregunta="¿Encaja con la marca y con On Board Club? ¿Cómo se comunica? ¿Qué aprendemos del cliente?"
        paso={paso}
        fuente={
          <>
            Socios Plus: datos oficiales de la presentación del reto. Más en <Mas to="/comunicacion">Lanzamiento › Plan de comunicación</Mas> (puntos de contacto, KPIs y campaña)
          </>
        }
      >
        <div className="pr-mkt">
          <div className="pr-tarjetas" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 24 }}>
            <Tarjeta titulo="Dentro de On Board Club" dato="Marca">
              <p>Una función más de On Board Club, nunca una app aparte. «Pide sin levantarte, recoge sin colas.»</p>
            </Tarjeta>
            <Tarjeta franja="navy" titulo="Canales que ya existen" dato={num(FO_OFICIAL.sociosPlus)}>
              <p>socios Plus sin instalar nada. Email de confirmación, WhatsApp antes del viaje, QR en mesas y portal wifi.</p>
            </Tarjeta>
            <Tarjeta franja="naranja" titulo="Aprender del cliente" dato="Datos">
              <p>Qué se pide, cuándo y en qué franja; valoración tras el viaje y KPIs por pieza para decidir qué escalar.</p>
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
      'EQUIPO DE SELECCIÓN. Aquí habla cada miembro presente: nombre y rol, una línea cada uno.',
      '«No os vamos a contar adjetivos. Os vamos a enseñar lo que hemos hecho… y dentro de tres minutos lo vais a usar vosotros.»',
      '(clic) Leed los bloques en voz alta, rápido, como una lista de entregables.',
      'Interacción pactada: «¿Quién ha abierto ya la web del proyecto? (manos) Todo lo que habéis visto hoy está ahí, con sus fuentes; y el código, en GitHub.»',
    ],
    contenido: ({ paso }) => (
      <Perfil
        perfil="el equipo de selección"
        pregunta="¿Quiénes sois y qué sabéis hacer?"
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
              <p>{m.rol}</p>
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
      '«Bajamar Express, una cafetería y la franja de mañana. Una semana 0 de preparación, dos de línea base sin servicio y cuatro con servicio. Y un grupo de control: el Bañaderos Express, mismo tipo de buque y misma ruta.»',
      '(clic) «Cuatro hipótesis, las del reto, cada una con su umbral de éxito y de parada escritos antes de empezar.» Leed solo los titulares; los umbrales están en pantalla.',
      'Interacción pactada: «¿Qué número tendríais que ver en la semana 6 para decir que sí? Apuntadlo. Comparadlo luego con lo que pone en la web.»',
      '(clic) «En la semana 6 hay tres salidas: escalar, ajustar y repetir una vez, o parar. Y los criterios de parada se pueden activar cualquier semana.»',
    ],
    contenido: ({ paso }) => (
      <div className="pr-slide">
        <Rotulo>El piloto · Bajamar Express · franja de mañana</Rotulo>
        <h2 className="pr-h2" style={{ fontSize: 68, marginTop: 20 }}>
          6 semanas para decidir <em>con datos</em>
        </h2>
        <div className="pr-semanas">
          {[
            ['Semana 0', 'Preparación', ''],
            ['Semana 1', 'Línea base', 'base'],
            ['Semana 2', 'Línea base', 'base'],
            ['Semana 3', 'Despliegue', 'serv'],
            ['Semana 4', 'Ajuste', 'serv'],
            ['Semana 5', 'Servicio estable', 'serv'],
            ['Semana 6', 'Decisión', 'serv'],
          ].map(([w, t, c]) => (
            <div key={w} className={`pr-semana ${c}`}>
              <div className="w">{w}</div>
              <div className="t">{t}</div>
            </div>
          ))}
        </div>
        <div className="pr-semanas-ley">
          <span>
            <i style={{ background: '#e3ebf7', border: '2px solid #c9d8ef' }} />2 de línea base, sin servicio
          </span>
          <span>
            <i style={{ background: 'var(--navy)' }} />4 con FredOnBoard
          </span>
          <span>Control: Bañaderos Express, mismo tipo de buque y ruta, sin servicio</span>
        </div>
        <Revela ver={paso >= 1}>
          <div className="pr-tarjetas pr-kpis">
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
          <span className="pr-pastilla navy">Semana 6</span>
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
        <p className="pr-fuente">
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
            <p className="pr-lead">Una versión sencilla y abierta. Pedid vosotros y miradlo llegar a la barra y al panel del manager.</p>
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
