// Diapositivas para el perfil de marketing. Se insertan en la presentación con `...DIAPOS_MARKETING`
// dentro de DIAPOSITIVAS (diapositivas.tsx). Archivo propio para poder trabajarlo aparte.
//
// Seis diapositivas, una idea cada una, siguiendo el viaje: Plus → avisos → cartelería → pantallas del salón → redes → KPIs.
// Todo es maqueta HTML/CSS (sin imágenes, salvo el logotipo de Talento Canario). Lo que es propuesta o dato de
// ejemplo se rotula como tal en pantalla. Solo se anima `transform` y `opacity`; con prefers-reduced-motion las
// animaciones en bucle se detienen y se muestra un fotograma fijo. Estilos en marketing.css (prefijo mk-).
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { animate, motion, useReducedMotion } from 'framer-motion'
import { QRCodeSVG } from 'qrcode.react'
import type { Diapositiva } from './diapositivas'
import { FO_OFICIAL } from '../data/canarias'
import { totales, eur, num } from '../data/bajamar'
import { fechaLarga, inicioServicio } from './calendarioPiloto'
import './marketing.css'

type P = { paso: number; activa: boolean }

/* ------------------------------------------------------------------ utilidades (copiadas de diapositivas.tsx) */
const EASE = [0.22, 1, 0.36, 1] as const
const urlVivo = () => window.location.href.split('#')[0] + '#/app/vivo'
/** Miles con punto también para 4 cifras (es-ES no agrupa 1240). */
const miles = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
const v = (o: Record<string, string | number>) => o as CSSProperties

function Revela({ ver, children, className, retardo = 0 }: { ver: boolean; children: ReactNode; className?: string; retardo?: number }) {
  return (
    <motion.div
      className={className}
      initial={false}
      animate={ver ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }}
      transition={{ duration: 0.55, ease: EASE, delay: ver ? retardo : 0 }}
      aria-hidden={!ver}
      style={{ pointerEvents: ver ? undefined : 'none' }}
    >
      {children}
    </motion.div>
  )
}

function Entra({ i = 0, children, className }: { i?: number; children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: EASE, delay: 0.2 + i * 0.12 }}>
      {children}
    </motion.div>
  )
}

const Rotulo = ({ children }: { children: ReactNode }) => <div className="pr-rotulo">{children}</div>

const Mas = ({ to, children }: { to: string; children: ReactNode }) => (
  <a href={`#${to}`} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
)

/** Pie común: solo el enlace a la web. */
const Pie = ({ s }: { s?: string }) => (
  <p className="pr-fuente mk-pie">
    Más en <Mas to={`/comunicacion${s ? `?s=${s}` : ''}`}>Lanzamiento › Plan de comunicación</Mas>
  </p>
)

/** Número que cuenta hasta `a` (al montar desde `de`, y después desde el valor anterior). Escribe en el DOM, sin re-render por fotograma. */
function Cuenta({ a, de, dec = 0, activa, retardo = 0, dur = 1.5, fmt }: { a: number; de?: number; dec?: number; activa: boolean; retardo?: number; dur?: number; fmt?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const actual = useRef<number>(de ?? a)
  const quieto = !!useReducedMotion()
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const f = fmt ?? ((n: number) => num(n, dec))
    if (!activa || quieto) {
      actual.current = a
      el.textContent = f(a)
      return
    }
    el.textContent = f(actual.current)
    const c = animate(actual.current, a, {
      duration: dur,
      delay: retardo,
      ease: EASE,
      onUpdate: (x) => {
        actual.current = x
        el.textContent = f(x)
      },
    })
    return () => c.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, activa, quieto])
  return <span ref={ref} className="mk-num" />
}

/* ------------------------------------------------------------------ iconos */
const Ic = {
  corazon: <path d="M12 20.5s-7.8-4.7-9.5-9.6C1.3 7.4 3.6 4 7 4c2.1 0 3.9 1.2 5 3 1.1-1.8 2.9-3 5-3 3.4 0 5.7 3.4 4.5 6.9-1.7 4.9-9.5 9.6-9.5 9.6z" />,
  comentario: <path d="M20.5 11.5a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.6-4.2A8.5 8.5 0 1 1 20.5 11.5z" />,
  enviar: <path d="M21.5 3 10.4 14.1M21.5 3l-7 18-3.9-6.9L3.5 10z" />,
  guardar: <path d="M6 3.5h12v17l-6-4.6-6 4.6z" />,
  musica: (
    <>
      <path d="M9 18V5.5l11-2V16" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </>
  ),
  camara: (
    <>
      <rect x="3" y="6.5" width="18" height="13" rx="3" />
      <circle cx="12" cy="13" r="3.6" />
      <path d="M8.5 6.5 10 4h4l1.5 2.5" />
    </>
  ),
  atras: <path d="M15 4.5 7.5 12l7.5 7.5" />,
  mas: (
    <>
      <circle cx="5" cy="12" r="1.2" />
      <circle cx="12" cy="12" r="1.2" />
      <circle cx="19" cy="12" r="1.2" />
    </>
  ),
  recomendar: <path d="M7 10.5V20H3.5v-9.5zM7 10.5l4-7c1.6 0 2.6 1.2 2.2 2.8L12.6 9h6c1.3 0 2.2 1.2 1.9 2.4l-1.8 6.8c-.3 1-1.1 1.8-2.2 1.8H7" />,
  repost: <path d="M17 3.5 20.5 7 17 10.5M3.5 11V9.5A2.5 2.5 0 0 1 6 7h14.5M7 20.5 3.5 17 7 13.5m13.5-.5v1.5A2.5 2.5 0 0 1 18 17H3.5" />,
  clip: <path d="m20 11.5-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4L15 7" />,
  microfono: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </>
  ),
  check: <path d="M4 12.5 9 17.5 20 6.5" />,
}
const Icono = ({ d, className, relleno }: { d: ReactNode; className?: string; relleno?: boolean }) => (
  <svg className={className} viewBox="0 0 24 24" fill={relleno ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={relleno ? 0 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
)

function Estado({ hora = '9:41', tinta = 'blanca' }: { hora?: string; tinta?: 'blanca' | 'negra' }) {
  return (
    <div className={`mk-estado ${tinta}`} aria-hidden>
      <span>{hora}</span>
      <span className="ic">
        <svg viewBox="0 0 18 12">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg viewBox="0 0 16 12">
          <path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0zM3.4 6.8a6.5 6.5 0 0 1 9.2 0l-1.4 1.4a4.5 4.5 0 0 0-6.4 0zM1 4.4a9.9 9.9 0 0 1 14 0l-1.4 1.4a7.9 7.9 0 0 0-11.2 0z" />
        </svg>
        <svg viewBox="0 0 27 12">
          <rect x=".5" y=".5" width="22" height="11" rx="3" fill="none" stroke="currentColor" opacity=".5" />
          <rect x="2.5" y="2.5" width="16" height="7" rx="1.5" />
          <rect x="24" y="4" width="2" height="4" rx="1" opacity=".5" />
        </svg>
      </span>
    </div>
  )
}

/** Marco de móvil (sin marca). */
function Movil({ children, className = '', hora, tinta }: { children: ReactNode; className?: string; hora?: string; tinta?: 'blanca' | 'negra' }) {
  return (
    <div className={`mk-movil ${className}`}>
      <div className="mk-movil-pantalla">
        {children}
        <Estado hora={hora} tinta={tinta} />
        <div className="mk-isla" />
      </div>
    </div>
  )
}

/** Silueta de un trimarán para los «fotos» simuladas. */
const Barco = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 160 34" aria-hidden>
    <path d="M2 26h138l16-7h-30l-6-9H62l-4-6H44l-3 6H30l-8 9H8z" fill="currentColor" />
    <path d="M10 29h132" stroke="currentColor" strokeWidth="2" opacity=".5" />
  </svg>
)

/* ================================================================== 1 · Dentro de Fred. Olsen Plus */
function AppFO({ paso, activa }: P) {
  return (
    <div className="mk-app">
      <div className="mk-app-cab">
        <div className="mk-app-marca">
          <span className="ban" />
          Fred. Olsen Express
        </div>
        <div className="mk-app-hola">Hola, Carmen</div>
        <div className="mk-app-plus">
          <div>
            <div className="et">Fred. Olsen Plus</div>
            <div className="niv">Socia Plus</div>
          </div>
          <div className="pts">
            <Cuenta a={paso >= 2 ? 1252 : 1240} activa={activa} dur={1.2} retardo={paso >= 2 ? 0.5 : 0} fmt={miles} />
            <small>Plus Points</small>
          </div>
        </div>
      </div>
      <div className="mk-app-cuerpo">
        <div className="mk-app-sec">Tu próximo viaje</div>
        <div className="mk-app-viaje">
          <div className="ruta">
            <b>Santa Cruz</b>
            <span className="fl" />
            <b>Agaete</b>
          </div>
          <div className="dat">Jue 14 ene · 08:00 · Bajamar Express</div>
        </div>
        <motion.div
          className="mk-app-fob"
          initial={activa ? { opacity: 0, scale: 0.92 } : false}
          animate={{ opacity: 1, scale: paso === 0 ? 1.02 : 1 }}
          transition={{ duration: 0.6, ease: EASE, delay: activa ? 0.7 : 0 }}
        >
          <div className="tag">Nuevo · FredOnBoard</div>
          <div className="tit">Pide tu desayuno a bordo</div>
          <div className="txt">Sin levantarte. Lo recoges en barra, sin colas.</div>
          <div className="pie">
            <span className="btn">Pedir ahora →</span>
            <span className="plus">+ Plus Points</span>
          </div>
          <span className="toque" />
        </motion.div>
        <div className="mk-app-accesos">
          {['Billetes', 'Mis viajes', 'Wifi a bordo', 'Ofertas'].map((t) => (
            <span key={t}>
              <i />
              {t}
            </span>
          ))}
        </div>
      </div>
      <div className="mk-app-tabs">
        {['Inicio', 'Viajes', 'Plus', 'Perfil'].map((t, i) => (
          <span key={t} className={i === 0 ? 'on' : ''}>
            <i />
            {t}
          </span>
        ))}
      </div>
      <motion.div className="mk-app-velo" initial={false} animate={{ opacity: paso >= 1 ? 1 : 0 }} transition={{ duration: 0.4 }} />
      <motion.div className="mk-app-hoja" initial={false} animate={{ y: paso >= 1 ? '0%' : '104%' }} transition={{ duration: 0.6, ease: EASE }}>
        <div className="asa" />
        <div className="tit">Tu desayuno</div>
        <div className="linea">
          <span>Barraquito</span>
          <span>× 1</span>
        </div>
        <div className="linea">
          <span>Bollería canaria</span>
          <span>× 1</span>
        </div>
        <div className="sub">Franja de recogida en barra</div>
        <div className="franjas">
          <span>08:00</span>
          <span className="on">08:15</span>
          <span>08:30</span>
        </div>
        <div className="mk-conf">
          <motion.span initial={false} animate={{ opacity: paso >= 2 ? 0 : 1 }}>
            Confirmar pedido
          </motion.span>
          <motion.span className="ok" initial={false} animate={{ opacity: paso >= 2 ? 1 : 0 }}>
            ✓ Pedido confirmado
          </motion.span>
        </div>
        <Revela ver={paso >= 2} className="ganado" retardo={0.3}>
          Has sumado <b>+12 Plus Points</b>
        </Revela>
      </motion.div>
    </div>
  )
}

function SPlus({ paso, activa }: P) {
  const lista = ['Abre la app de siempre', 'Pide sin levantarse, con franja de recogida', 'Suma Plus Points con el pedido']
  return (
    <div className="pr-slide mk mk-plus">
      <div className="mk-plus-grid">
        <div className="mk-plus-txt">
          <Rotulo>Así lo vemos · propuesta</Rotulo>
          <h2 className="pr-h2 mk-h2">
            Integración con la app <em>Fred. Olsen Plus</em>
          </h2>
          <p className="mk-lead">
            {miles(FO_OFICIAL.sociosPlus)} socios ya llevan su app en el bolsillo. FredOnBoard sería una tarjeta más dentro: <b>cero descargas nuevas.</b>
          </p>
          <ol className="mk-plus-pasos">
            {lista.map((t, i) => (
              <li key={t} className={paso >= i ? 'on' : ''}>
                <span className="n">0{i + 1}</span>
                {t}
              </li>
            ))}
          </ol>
          <p className="mk-nota">Maqueta genérica: no reproduce la interfaz real de su app.</p>
        </div>
        <div className="mk-plus-escena">
          <div className="mk-plus-halo" />
          <div className="mk-plus-aro" />
          <motion.div
            className="mk-plus-3d"
            initial={activa ? { opacity: 0, y: 60, rotateY: -28 } : false}
            animate={{ opacity: 1, y: 0, rotateY: -12 }}
            transition={{ duration: 1, ease: EASE, delay: 0.1 }}
          >
            <Movil tinta="blanca">
              <AppFO paso={paso} activa={activa} />
            </Movil>
          </motion.div>
          <Revela ver={paso >= 2} className="mk-plus-badge" retardo={0.45}>
            <b>+12</b>
            <span>
              Plus Points
              <small>por el pedido · ejemplo</small>
            </span>
          </Revela>
          <Revela ver={paso >= 1} className="mk-plus-chip" retardo={0.3}>
            <i />
            Recogida 08:15 · sin colas
          </Revela>
        </div>
      </div>
      <Pie s="puntos-de-contacto" />
    </div>
  )
}

/* ================================================================== 2 · Los avisos que ya envían */
function Email() {
  return (
    <div className="mk-mail">
      <div className="mk-mail-barra">
        <i />
        <i />
        <i />
        <span>Bandeja de entrada</span>
      </div>
      <div className="mk-mail-cab">
        <span className="av">FO</span>
        <div>
          <b>Fred. Olsen Express</b>
          <span>para mí · lun 4 ene, 10:12</span>
        </div>
      </div>
      <div className="mk-mail-asunto">Reserva confirmada · Santa Cruz → Agaete</div>
      <div className="mk-mail-cuerpo">
        <div className="banda">
          <span>Fred. Olsen Express</span>
          <span className="b">Tu billete</span>
        </div>
        <div className="hola">¡Gracias, Carmen! Tu reserva está confirmada.</div>
        <div className="billete">
          <div>
            <small>Ida</small>
            <b>Jue 14 ene · 08:00</b>
          </div>
          <div>
            <small>Buque</small>
            <b>Bajamar Express</b>
          </div>
          <div>
            <small>Localizador</small>
            <b>FOE7K2</b>
          </div>
        </div>
        <div className="fob">
          <div className="taza" aria-hidden>
            <i />
          </div>
          <div>
            <div className="t">Tu viaje empieza antes</div>
            <div className="d">Pide tu desayuno y recógelo a bordo, sin colas.</div>
            <span className="btn">Pide tu desayuno antes de embarcar →</span>
          </div>
          <span className="mk-anota">Bloque nuevo</span>
        </div>
        <div className="legal">
          <i />
          <i />
          <i />
        </div>
      </div>
    </div>
  )
}

function WhatsApp() {
  return (
    <div className="mk-wa">
      <div className="mk-wa-cab">
        <Icono d={Ic.atras} className="at" />
        <span className="av">FO</span>
        <div>
          <b>
            Fred. Olsen Express <span className="ver">✓</span>
          </b>
          <span>Cuenta de empresa</span>
        </div>
      </div>
      <div className="mk-wa-chat">
        <div className="dia">Miércoles</div>
        <div className="bur">
          Hola, Carmen: ya falta poco para tu viaje a Agaete. Salida <b>mañana, jueves 14, a las 08:00</b> en el Bajamar Express.
          <span className="h">18:30</span>
        </div>
        <div className="bur nuevo">
          <div className="prev">
            <div className="img">
              <b>FredOnBoard</b>
              <span>Pide sin levantarte</span>
            </div>
            <div className="dom">fobd.es</div>
          </div>
          Ahora puedes pedir tu desayuno antes de embarcar y recogerlo sin colas → <u>fobd.es/K7Q2</u>
          <span className="h">18:30 ✓✓</span>
          <span className="mk-anota">Línea nueva</span>
        </div>
        <div className="sms">o por SMS, con el mismo enlace corto</div>
      </div>
      <div className="mk-wa-entrada">
        <span className="campo">Mensaje</span>
        <span className="mic">
          <Icono d={Ic.microfono} />
        </span>
      </div>
    </div>
  )
}

function Push({ ver }: { ver: boolean }) {
  return (
    <div className="mk-lock">
      <div className="fondo">
        <span className="sol" />
        <span className="mar" />
        <Barco className="barco" />
      </div>
      <Estado hora="" tinta="blanca" />
      <div className="hora">08:12</div>
      <div className="fecha">jueves, 14 de enero</div>
      <div className="noti">
        <span className="ico">FO</span>
        <div>
          <div className="cab">
            <b>Fred. Olsen Express</b>
            <span>ahora</span>
          </div>
          <div className="t">Ya estás a bordo del Bajamar Express</div>
          <div className="d">Tu café te espera: pídelo desde tu mesa y recógelo a las 08:30, sin colas.</div>
        </div>
        <span className="mk-anota">Aviso nuevo</span>
      </div>
      <motion.div className="noti peq" initial={false} animate={ver ? { opacity: 1, y: 0 } : { opacity: 0, y: -16 }} transition={{ duration: 0.5, ease: EASE, delay: ver ? 1.3 : 0 }}>
        <span className="ico am">✓</span>
        <div>
          <div className="cab">
            <b>FredOnBoard</b>
            <span>08:31</span>
          </div>
          <div className="t">Tu pedido está listo</div>
          <div className="d">Enseña tu QR en barra y llévatelo.</div>
        </div>
      </motion.div>
    </div>
  )
}

function SAvisos({ paso }: P) {
  const hitos = [
    { cuando: 'Al comprar el billete', canal: 'Email de confirmación' },
    { cuando: 'El día antes', canal: 'WhatsApp o SMS' },
    { cuando: 'Ya a bordo', canal: 'Notificación push' },
  ]
  return (
    <div className="pr-slide mk mk-avisos">
      <Rotulo>Puntos de contacto que ya tienen</Rotulo>
      <h2 className="pr-h2 mk-h2">
        Los avisos que ya envían, <em>con un botón más</em>
      </h2>
      <div className="mk-linea">
        <div className="base" />
        <motion.div className="hecho" initial={false} animate={{ scaleX: [0.015, 1 / 6, 1 / 2, 5 / 6][Math.min(paso, 3)] }} transition={{ duration: 0.7, ease: EASE }} />
        {hitos.map((h, i) => (
          <div key={h.canal} className={`mk-hito${paso > i ? ' on' : ''}`} style={{ left: `${((i * 2 + 1) / 6) * 100}%` }}>
            <span className="pt" />
            <span className="cu">{h.cuando}</span>
            <span className="ca">{h.canal}</span>
          </div>
        ))}
      </div>
      <div className="mk-avisos-cols">
        <Revela ver={paso >= 1}>
          <Email />
        </Revela>
        <Revela ver={paso >= 2}>
          <WhatsApp />
        </Revela>
        <Revela ver={paso >= 3}>
          <Push ver={paso >= 3} />
        </Revela>
      </div>
      <Pie s="puntos-de-contacto" />
    </div>
  )
}

/* ================================================================== 3 · Cartelería */
function QR({ size }: { size: number }) {
  return <QRCodeSVG value={urlVivo()} size={size} fgColor="#071c45" bgColor="#ffffff" marginSize={0} />
}

function EscMupi() {
  return (
    <div className="mk-esc mk-esc-mupi">
      <div className="luz" />
      <div className="suelo" />
      <div className="mk-mupi">
        <div className="brillo" />
        <div className="marco">
          <div className="cartel">
            <div className="cielo" />
            <div className="sol" />
            <div className="mar" />
            <Barco className="barco" />
            <div className="marca">Fred. Olsen Express</div>
            <div className="tit">
              Pide sin
              <br />
              levantarte.
            </div>
            <div className="sub">Recoge sin colas.</div>
            <div className="qr">
              <QR size={64} />
              <span>
                Escanea y pide
                <b>antes de embarcar</b>
              </span>
            </div>
            <div className="fob">FredOnBoard · Bajamar Express</div>
          </div>
        </div>
        <div className="poste" />
      </div>
      <div className="sombra" />
      <div className="mk-esc-et">
        <b>A · Mupi</b> Terminal de Santa Cruz
      </div>
    </div>
  )
}

function EscMesa() {
  return (
    <div className="mk-esc mk-esc-mesa">
      <div className="pared" />
      <div className="ventana">
        <span className="cielo" />
        <span className="mar" />
        <Barco className="isla" />
      </div>
      <div className="mesa" />
      <div className="sombra" />
      <div className="mk-tent">
        <div className="cara tras" />
        <div className="cara frente">
          <div className="foto">
            <span className="taza" />
          </div>
          <div className="tit">
            Pide sin
            <br />
            levantarte.
          </div>
          <div className="fila">
            <span className="pasos">
              Escanea
              <br />
              Elige franja
              <br />
              Recoge sin colas
            </span>
            <span className="qr">
              <QR size={62} />
            </span>
          </div>
          <div className="franja">FredOnBoard</div>
        </div>
      </div>
      <div className="taza-mesa">
        <span className="plato" />
        <span className="cuerpo" />
        <span className="cafe" />
      </div>
      <div className="mk-esc-et">
        <b>B · Tarjeta de mesa</b> Salón del Bajamar
      </div>
    </div>
  )
}

function EscBarra() {
  return (
    <div className="mk-esc mk-esc-barra">
      <div className="fondo" />
      <div className="estantes">
        <i />
        <i />
      </div>
      <div className="lampara" />
      <div className="encimera" />
      <div className="frente" />
      <div className="vaso">
        <span className="tapa" />
        <span className="cuerpo" />
      </div>
      <div className="bolsa" />
      <div className="mk-vinilo">
        <span className="arr">↑</span>
        <span className="sup">Pedidos FredOnBoard</span>
        <b>
          Recoge
          <br />
          aquí
        </b>
        <span className="inf">Enseña tu QR · Pick-up · Abholung</span>
      </div>
      <div className="mk-esc-et">
        <b>C · Vinilo</b> Barra de la cafetería
      </div>
    </div>
  )
}

function SCarteleria({ paso }: P) {
  return (
    <div className="pr-slide mk mk-cart">
      <Rotulo>Cartelería · tres piezas nuevas · propuesta</Rotulo>
      <h2 className="pr-h2 mk-h2">
        Pide sin levantarte. <em>Recoge sin colas.</em>
      </h2>
      <div className="mk-cart-cols">
        <Entra i={1}>
          <EscMupi />
        </Entra>
        <Revela ver={paso >= 1}>
          <EscMesa />
        </Revela>
        <Revela ver={paso >= 2}>
          <EscBarra />
        </Revela>
      </div>
      <Pie />
    </div>
  )
}

/* ================================================================== 5 · Redes */
function Reel({ activa }: { activa: boolean }) {
  const k = (n: number) => v({ '--k': n })
  return (
    <div className={`mk-reel${activa ? ' mk-on' : ''}`}>
      {/* 1 · POV */}
      <div className="mk-r-esc e1" style={k(0)}>
        <span className="sol" />
        <div className="taza">
          <span className="vapor v1" />
          <span className="vapor v2" />
          <span className="vapor v3" />
          <span className="cuerpo" />
          <span className="asa" />
        </div>
        <div className="txt">
          <span className="pop pov" style={v({ '--i': 0 })}>
            POV:
          </span>
          <span className="pop g" style={v({ '--i': 1 })}>
            son las 7:45
          </span>
          <span className="pop m" style={v({ '--i': 2 })}>
            y tu café ya te espera
          </span>
        </div>
      </div>
      {/* 2 · Franjas */}
      <div className="mk-r-esc e2" style={k(1)}>
        <div className="txt">
          <span className="pop g" style={v({ '--i': 0 })}>
            Eliges
            <br />
            franja.
          </span>
        </div>
        <div className="franjas">
          <span className="pop" style={v({ '--i': 1 })}>
            07:45
          </span>
          <span className="pop sel" style={v({ '--i': 2 })}>
            08:00
            <i className="on" />
          </span>
          <span className="pop" style={v({ '--i': 3 })}>
            08:15
          </span>
          <span className="dedo" />
        </div>
      </div>
      {/* 3 · QR */}
      <div className="mk-r-esc e3" style={k(2)}>
        <div className="txt">
          <span className="pop g" style={v({ '--i': 0 })}>
            Enseñas
            <br />
            el QR.
          </span>
        </div>
        <div className="qr pop" style={v({ '--i': 1 })}>
          <QR size={170} />
          <span className="scan" />
        </div>
      </div>
      {/* 4 · Sin colas */}
      <div className="mk-r-esc e4" style={k(3)}>
        <div className="txt">
          <span className="pop xg" style={v({ '--i': 0 })}>
            Sin
            <br />
            colas.
          </span>
          <span className="pop m" style={v({ '--i': 2 })}>
            FredOnBoard · Bajamar Express
          </span>
        </div>
      </div>
      <span className="corazon-grande">
        <Icono d={Ic.corazon} relleno />
      </span>
      <div className="mk-r-cab">
        <b>Reels</b>
        <Icono d={Ic.camara} />
      </div>
      <div className="mk-r-lado">
        <span>
          <span className="ic-cor">
            <Icono d={Ic.corazon} />
            <Icono d={Ic.corazon} relleno className="rojo" />
          </span>
          2.481
        </span>
        <span>
          <Icono d={Ic.comentario} />
          126
        </span>
        <span>
          <Icono d={Ic.enviar} />
          318
        </span>
        <span>
          <Icono d={Ic.mas} relleno />
        </span>
        <span className="disco" />
      </div>
      <div className="mk-r-pie">
        <div className="usu">
          <span className="av">FO</span>
          <b>fredolsenexpress</b>
          <span className="seg">Seguir</span>
        </div>
        <div className="cap">POV: el café ya está pedido y tú sigues en la cama. #BajamarExpress</div>
        <div className="aud">
          <Icono d={Ic.musica} />
          <span className="cinta">
            <span>Audio original · Fred. Olsen Express · Audio original · Fred. Olsen Express ·</span>
          </span>
        </div>
      </div>
      <div className="mk-r-prog">
        <i />
      </div>
    </div>
  )
}

function Carrusel({ activa }: { activa: boolean }) {
  return (
    <div className={`mk-ig${activa ? ' mk-on' : ''}`}>
      <div className="mk-ig-top">
        <b>Instagram</b>
        <span>
          <Icono d={Ic.corazon} />
          <Icono d={Ic.enviar} />
        </span>
      </div>
      <div className="mk-ig-usu">
        <span className="av">FO</span>
        <div>
          <b>fredolsenexpress</b>
          <span>Bajamar Express</span>
        </div>
        <Icono d={Ic.mas} relleno />
      </div>
      <div className="mk-ig-media">
        <div className="pista">
          <div className="sl s1">
            <span className="sol" />
            <span className="mar" />
            <Barco className="barco" />
            <div className="t">
              Ya puedes pedir
              <em>sin levantarte.</em>
            </div>
            <span className="des">Desliza →</span>
          </div>
          <div className="sl s2">
            <div className="t">3 pasos</div>
            <ol>
              <li>
                <i>1</i>Escanea el QR de tu mesa
              </li>
              <li>
                <i>2</i>Elige qué y a qué hora
              </li>
              <li>
                <i>3</i>Recoge en barra, sin colas
              </li>
            </ol>
          </div>
          <div className="sl s3">
            <div className="t">
              Pruébalo en tu próximo viaje <em>a Agaete.</em>
            </div>
            <div className="chips">
              <span>Barraquito</span>
              <span>Queso de Tenerife</span>
              <span>Plátano de Canarias</span>
            </div>
          </div>
        </div>
        <div className="cont">
          <span>1/3</span>
          <span>2/3</span>
          <span>3/3</span>
        </div>
      </div>
      <div className="mk-ig-acc">
        <Icono d={Ic.corazon} />
        <Icono d={Ic.comentario} />
        <Icono d={Ic.enviar} />
        <span className="puntos">
          <i />
          <i />
          <i />
          <b />
        </span>
        <Icono d={Ic.guardar} className="der" />
      </div>
      <div className="mk-ig-txt">
        <b>Les gusta a 1.204 personas</b>
        <p>
          <b>fredolsenexpress</b> El barraquito de las 8, pedido desde tu sitio y listo cuando bajas a la barra. Ni cola ni prisas. ¿Quién se viene en el del jueves?
        </p>
        <span className="ver">Ver los 87 comentarios</span>
      </div>
    </div>
  )
}

function LinkedIn() {
  return (
    <div className="mk-li">
      <div className="mk-li-top">
        <span className="in">in</span>
        <span className="buscar">Buscar</span>
      </div>
      <div className="mk-li-post">
        <div className="usu">
          <span className="av">FO</span>
          <div>
            <b>Fred. Olsen Express</b>
            <span>Transporte marítimo</span>
            <span>2 h · Editado</span>
          </div>
        </div>
        <p>
          <b>Talento canario a bordo.</b>
        </p>
        <p>Un equipo del programa Talento Canario ha diseñado FredOnBoard: pedir en la cafetería del Bajamar Express sin levantarte y recoger sin colas.</p>
        <p>Lo probaremos en un piloto de 6 semanas entre Santa Cruz y Agaete. Talento que se forma aquí y se queda aquí.</p>
        <p className="tags">#TalentoCanario #Zetta10 #Innovación</p>
        <div className="img">
          <img src="logos/talento-canario-blanco.png" alt="" />
          <b>
            Talento canario
            <br />
            <em>a bordo</em>
          </b>
          <span>FredOnBoard · piloto en el Bajamar Express</span>
        </div>
        <div className="reac">
          <span className="bolas">
            <i className="a" />
            <i className="b" />
            <i className="c" />
          </span>
          248 · 31 comentarios · 12 veces compartido
        </div>
        <div className="acc">
          <span>
            <Icono d={Ic.recomendar} />
            Recomendar
          </span>
          <span>
            <Icono d={Ic.comentario} />
            Comentar
          </span>
          <span>
            <Icono d={Ic.repost} />
            Compartir
          </span>
          <span>
            <Icono d={Ic.enviar} />
            Enviar
          </span>
        </div>
      </div>
    </div>
  )
}

function SRedes({ activa }: P) {
  return (
    <div className="pr-slide mk mk-redes">
      <div className="mk-redes-grid">
        <div className="mk-redes-txt">
          <Rotulo>Redes · ejemplos</Rotulo>
          <h2 className="pr-h2 mk-h2">
            Hecho para <em>parar el scroll</em>
          </h2>
          <ul className="mk-redes-ley">
            <li>
              <b>Reel · 10 s</b>
              Joven y residente digital. Se mide la retención.
            </li>
            <li>
              <b>Carrusel · 3</b>
              El paso a paso. Se miden guardados y compartidos.
            </li>
            <li>
              <b>LinkedIn</b>
              Talento canario. Se miden las interacciones.
            </li>
          </ul>
          <p className="mk-nota">Publicaciones y cifras de ejemplo.</p>
        </div>
        <div className="mk-redes-movs">
          <Entra i={0}>
            <div className="mk-et">Reel de Instagram</div>
            <Movil className="negro" tinta="blanca">
              <Reel activa={activa} />
            </Movil>
          </Entra>
          <Entra i={1}>
            <div className="mk-et">Carrusel</div>
            <Movil tinta="negra">
              <Carrusel activa={activa} />
            </Movil>
          </Entra>
          <Entra i={2}>
            <div className="mk-et">LinkedIn corporativo</div>
            <Movil tinta="negra">
              <LinkedIn />
            </Movil>
          </Entra>
        </div>
      </div>
      <Pie />
    </div>
  )
}

/* ================================================================== 6 · KPIs */
// Sin datos inventados: cinco KPIs con su fuente. Solo hay una cifra real (ticket medio en barra, línea base ene–abr)
// y los objetivos que ya fija el plan del piloto (Piloto.tsx: H1 adopción ≥ 5 %, H3 venta por pasajero ≥ +5 % sobre
// el control, satisfacción ≥ 4 de 5). Donde no hay objetivo en el plan: «se fija en el piloto».
const CANALES = ['Email de confirmación', 'WhatsApp del día antes', 'QR en la mesa', 'Portal wifi On Board Club']
const META_ADOPCION = 5
const META_VENTA = 5
const META_VALORACION = 4

const IcK = {
  movil: (
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 18.5h3" />
    </>
  ),
  embudo: <path d="M3.5 4.5h17l-6.5 8v6l-4 2v-8z" />,
  euro: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.6a4.5 4.5 0 1 0 0 6.8M7 10.5h6M7 13.5h6" />
    </>
  ),
  repetir: <path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5" />,
  estrella: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z" />,
}

type Kpi = { id: string; ico: ReactNode; nom: string; que: string; fuente: string; obj?: [string, string]; extra?: ReactNode }

function SKpis({ paso }: P) {
  const kpis: Kpi[] = [
    { id: 'adop', ico: IcK.movil, nom: 'Adopción', que: '% del pasaje que pide por la app', fuente: 'App frente al pasaje del día', obj: [`≥ ${num(META_ADOPCION)} %`, 'del pasaje'] },
    { id: 'conv', ico: IcK.embudo, nom: 'Conversión por canal', que: 'Pedidos ÷ quien recibe o ve cada canal', fuente: 'App, con un enlace o QR por canal' },
    {
      id: 'venta',
      ico: IcK.euro,
      nom: 'Venta por pasajero',
      que: 'App frente a barra y frente al Bañaderos',
      fuente: 'Ágora',
      obj: [`≥ +${num(META_VENTA)} %`, 'sobre el Bañaderos'],
      extra: (
        <div className="hoy">
          <span>Hoy</span> {eur(totales.ticketMedio, 2)} de ticket medio en barra
        </div>
      ),
    },
    { id: 'rep', ico: IcK.repetir, nom: 'Repetición', que: '% que vuelve a pedir en otra travesía', fuente: 'App, con el localizador o Plus' },
    { id: 'val', ico: IcK.estrella, nom: 'Valoración tras el viaje', que: 'Una sola pregunta, de 1 a 5', fuente: 'Encuesta en el email post-viaje', obj: [`≥ ${num(META_VALORACION)}`, 'de 5'] },
  ]
  return (
    <div className="pr-slide mk mk-kpis">
      <Rotulo>KPIs · lo que mediremos en el piloto</Rotulo>
      <h2 className="pr-h2 mk-h2">
        Cinco números para <em>saber si funciona</em>
      </h2>

      <div className="mk-k5-fila">
        {kpis.map((k, i) => (
          <Entra key={k.id} i={i} className={`mk-k5 ${k.id}`}>
            <span className="ico">
              <Icono d={k.ico} />
            </span>
            <div className="nom">{k.nom}</div>
            <div className="que">{k.que}</div>
            <div className="fuente">Fuente: {k.fuente}</div>
            {k.extra}
            {k.obj ? (
              <div className="obj">
                <span className="r">Objetivo</span>
                <b>{k.obj[0]}</b> <small>{k.obj[1]}</small>
              </div>
            ) : (
              <div className="obj fija">
                <span className="r">Objetivo</span>
                <em>se fija en el piloto</em>
              </div>
            )}
            {k.id === 'conv' && <span className="mk-k5-enlace">La apuesta ↓</span>}
          </Entra>
        ))}
      </div>

      <div className="mk-apuesta">
        <div className="lado">
          <span className="et">La apuesta · conversión por canal</span>
          <div className="cambia">
            <Revela ver={paso === 0} className="preg">
              <span>
                ¿Cuál convertirá más? <b>Apuesten.</b>
              </span>
            </Revela>
            <Revela ver={paso >= 1} className="corona" retardo={0.2}>
              <span>Lo sabremos desde el primer día de servicio, el {fechaLarga(inicioServicio)}</span>
            </Revela>
          </div>
        </div>
        {CANALES.map((t) => (
          <div key={t} className="canal">
            <span className="nom">{t}</span>
            <span className="val">?</span>
            <span className="pista" />
          </div>
        ))}
      </div>

      <Revela ver={paso >= 2} className="mk-volcar">
        <span className="t">Podemos volcarlo en su analítica</span>
        <span className="fl">→</span>
        <span className="chip">Google Analytics</span>
        <span className="chip">Looker Studio</span>
        <span className="d">junto a lo que ya miden de Ads y Meta. Integración por definir.</span>
      </Revela>
      <Pie s="kpis" />
    </div>
  )
}

/* ================================================================== 4 · Pantallas a bordo */
/** Taza de café para el último fotograma del spot. */
const IcoTaza = () => (
  <svg className="taza" viewBox="0 0 120 120" aria-hidden>
    <path d="M44 14c-6 8 6 12 0 22M60 10c-6 8 6 12 0 22M76 14c-6 8 6 12 0 22" fill="none" stroke="#071c45" strokeWidth="5" strokeLinecap="round" opacity=".45" />
    <path d="M18 46h76v22a30 30 0 0 1-30 30H48a30 30 0 0 1-30-30z" fill="#071c45" />
    <path d="M94 54h6a12 12 0 0 1 0 24h-8" fill="none" stroke="#071c45" strokeWidth="8" />
    <rect x="8" y="102" width="100" height="8" rx="4" fill="#071c45" />
    <rect x="30" y="58" width="10" height="26" rx="5" fill="#fff" opacity=".25" />
  </svg>
)

function STv({ activa }: { activa: boolean }) {
  const k = (n: number) => v({ '--k': n })
  return (
    <div className={`mk-tv-spot${activa ? ' mk-on' : ''}`}>
      <div className="izq">
        <div className="mk-r-esc t1" style={k(0)}>
          <span className="sol" />
          <span className="mar" />
          <div className="txt">
            <span className="pop g" style={v({ '--i': 0 })}>
              Buenos días a bordo.
            </span>
            <span className="pop m" style={v({ '--i': 2 })}>
              ¿Un café sin hacer cola?
            </span>
          </div>
        </div>
        <div className="mk-r-esc t2" style={k(1)}>
          <div className="txt">
            <span className="pop g" style={v({ '--i': 0 })}>
              Pídelo sin levantarte.
            </span>
          </div>
          <div className="pie">
            <span className="pop m" style={v({ '--i': 1 })}>
              Elige tu franja de recogida
            </span>
            <div className="franjas">
              <span className="pop" style={v({ '--i': 2 })}>
                08:15
              </span>
              <span className="pop sel" style={v({ '--i': 3 })}>
                08:30
              </span>
              <span className="pop" style={v({ '--i': 4 })}>
                08:45
              </span>
            </div>
          </div>
        </div>
        <div className="mk-r-esc t3" style={k(2)}>
          <div className="txt">
            <span className="pop g" style={v({ '--i': 0 })}>
              Te avisamos cuando está listo.
            </span>
          </div>
          <div className="pop aviso" style={v({ '--i': 2 })}>
            <span className="ic">F</span>
            <span>
              <b>FredOnBoard · ahora</b>
              Tu pedido está listo. Recógelo en barra.
            </span>
          </div>
        </div>
        <div className="mk-r-esc t4" style={k(3)}>
          <div className="fila">
            <span className="pop xg" style={v({ '--i': 0 })}>
              Sin
              <br />
              colas.
            </span>
            <span className="pop vis" style={v({ '--i': 1 })}>
              <IcoTaza />
            </span>
          </div>
          <span className="pop m" style={v({ '--i': 2 })}>
            Pide desde tu mesa · recoge en barra
          </span>
        </div>
        <div className="mk-r-prog">
          <i />
        </div>
      </div>
      <div className="der">
        <span className="et">Escanea y pide</span>
        <QR size={128} />
        <b>FredOnBoard</b>
      </div>
    </div>
  )
}

/* Salón en perspectiva de un punto: lienzo de 1124 × 780 (el ancho de la columna), punto de fuga en (562, 300).
   Un punto a profundidad s (1 = primer plano) con desplazamiento x, y se proyecta en (562 + x·s, 300 + y·s). */
const SAL = { w: 1124, h: 780, fx: 562, fy: 300, fondo: 0.3125 }
const pt = (x: number, y: number, s: number) => `${SAL.fx + x * s},${SAL.fy + y * s}`
// Ojo a 480 px del suelo y a 300 del techo (en primer plano); mesas con bancos corridos de 240 de alto
const SUELO = 480
const TECHO = -300
const ZOCALO = 140
const FILAS = [0.42, 0.54, 0.72, 1]
const MESAS = [-390, 0, 390]
const OJOS_BUEY = [0.9, 0.74, 0.6]

function Salon() {
  const f = SAL.fondo
  const M = SAL.w / 2
  const luz = (x: number) => [pt(x - 24, TECHO, 0.95), pt(x + 24, TECHO, 0.95), pt(x + 8, TECHO, 0.36), pt(x - 8, TECHO, 0.36)].join(' ')
  const pared = (X: number) => [pt(X, TECHO, 1), pt(X, TECHO, f), pt(X, SUELO, f), pt(X, SUELO, 1)].join(' ')
  const zocalo = (X: number) => [pt(X, SUELO - ZOCALO, 1), pt(X, SUELO - ZOCALO, f), pt(X, SUELO, f), pt(X, SUELO, 1)].join(' ')
  return (
    <svg className="mk-salon-svg" viewBox={`0 0 ${SAL.w} ${SAL.h}`} preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="mk-s-techo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#262d3a" />
          <stop offset="1" stopColor="#4a546b" />
        </linearGradient>
        <linearGradient id="mk-s-fondo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dfe4ec" />
          <stop offset="1" stopColor="#c3cbd8" />
        </linearGradient>
        <linearGradient id="mk-s-pi" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c6cfdb" />
          <stop offset="1" stopColor="#e6eaf1" />
        </linearGradient>
        <linearGradient id="mk-s-pd" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#c6cfdb" />
          <stop offset="1" stopColor="#e6eaf1" />
        </linearGradient>
        <linearGradient id="mk-s-suelo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4d5669" />
          <stop offset="1" stopColor="#262b36" />
        </linearGradient>
        <linearGradient id="mk-s-mar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe3fb" />
          <stop offset=".5" stopColor="#8ec5ef" />
          <stop offset=".52" stopColor="#2d6fb0" />
          <stop offset="1" stopColor="#0f3d73" />
        </linearGradient>
        <linearGradient id="mk-s-resp" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2563c4" />
          <stop offset="1" stopColor="#0b3478" />
        </linearGradient>
        {/* Mesa con dos bancos corridos (sin plazas numeradas: en el barco no hay asiento asignado), vista
            desde atrás, en unidades de primer plano, con el origen en el suelo y en el centro */}
        <g id="mk-mesa">
          <ellipse cx="0" cy="-2" rx="170" ry="14" fill="rgba(0,0,0,.25)" />
          {/* banco del otro lado de la mesa: respaldo y cojín */}
          <rect x="-150" y="-236" width="300" height="96" rx="20" fill="url(#mk-s-resp)" />
          <rect x="-140" y="-228" width="280" height="10" rx="5" fill="rgba(255,255,255,.18)" />
          <rect x="-156" y="-146" width="312" height="22" rx="8" fill="#082459" />
          {/* mesa */}
          <rect x="-8" y="-126" width="16" height="80" fill="#8a96aa" />
          <ellipse cx="0" cy="-46" rx="46" ry="7" fill="#6d7a90" />
          <rect x="-132" y="-160" width="264" height="18" rx="6" fill="#f4f6fa" />
          <rect x="-132" y="-148" width="264" height="8" rx="4" fill="#c9d1dd" />
          {/* banco de este lado, de espaldas: respaldo corrido y patas */}
          <rect x="-140" y="-44" width="12" height="44" rx="3" fill="#232833" />
          <rect x="128" y="-44" width="12" height="44" rx="3" fill="#232833" />
          <rect x="-156" y="-100" width="312" height="62" rx="20" fill="url(#mk-s-resp)" />
          <rect x="-146" y="-92" width="10" height="44" rx="5" fill="rgba(255,255,255,.14)" />
          <rect x="-156" y="-52" width="312" height="16" rx="6" fill="#082459" />
        </g>
        {/* Pasajeros sentados al otro lado de la mesa (siluetas sencillas) */}
        <g id="mk-pasajero">
          <circle cx="0" cy="-272" r="26" fill="#3b4f78" />
          <path d="M-46 -160 C-46 -205 -30 -236 0 -238 C30 -236 46 -205 46 -160 Z" fill="#3b4f78" />
        </g>
        {/* Tarjeta QR de sobremesa */}
        <g id="mk-qr-mesa">
          <path d="M-26 0 L-22 -58 H22 L26 0 Z" fill="#fff" stroke="#c9d1dd" strokeWidth="2" />
          <rect x="-18" y="-54" width="36" height="9" rx="2" fill="#0b3478" />
          <rect x="-14" y="-40" width="28" height="28" fill="#0b3478" />
          <rect x="-10" y="-36" width="8" height="8" fill="#fff" />
          <rect x="2" y="-36" width="8" height="8" fill="#fff" />
          <rect x="-10" y="-24" width="8" height="8" fill="#fff" />
          <rect x="3" y="-23" width="4" height="4" fill="#fff" />
        </g>
      </defs>

      {/* Techo con dos líneas de luz que fugan hacia el fondo */}
      <polygon points={[pt(-M, TECHO, 1), pt(M, TECHO, 1), pt(M, TECHO, f), pt(-M, TECHO, f)].join(' ')} fill="url(#mk-s-techo)" />
      {[-430, 430].map((x) => (
        <g key={x}>
          <polygon points={luz(x)} fill="rgba(255,240,200,.25)" stroke="rgba(255,240,200,.25)" strokeWidth="14" strokeLinejoin="round" />
          <polygon points={luz(x)} fill="#fff6e0" />
        </g>
      ))}

      {/* Pared del fondo, paredes laterales, zócalo con pasamanos y suelo con pasillo central */}
      <rect x={SAL.fx - M * f} y={SAL.fy + TECHO * f} width={SAL.w * f} height={(SUELO - TECHO) * f} fill="url(#mk-s-fondo)" />
      <rect x={SAL.fx - M * f} y={SAL.fy + (SUELO - ZOCALO) * f} width={SAL.w * f} height={ZOCALO * f} fill="#3b4863" />
      <polygon points={pared(-M)} fill="url(#mk-s-pi)" />
      <polygon points={pared(M)} fill="url(#mk-s-pd)" />
      <polygon points={zocalo(-M)} fill="#3b4863" />
      <polygon points={zocalo(M)} fill="#3b4863" />
      {[-M, M].map((X) => (
        <line key={X} x1={SAL.fx + X} y1={SAL.fy + SUELO - ZOCALO} x2={SAL.fx + X * f} y2={SAL.fy + (SUELO - ZOCALO) * f} stroke="#f4f6fa" strokeWidth="5" />
      ))}
      <polygon points={[pt(-M, SUELO, f), pt(M, SUELO, f), pt(M, SUELO, 1), pt(-M, SUELO, 1)].join(' ')} fill="url(#mk-s-suelo)" />
      <polygon points={[pt(-60, SUELO, f), pt(60, SUELO, f), pt(60, SUELO, 1.2), pt(-60, SUELO, 1.2)].join(' ')} fill="#1d3a70" opacity=".55" />

      {/* Ojos de buey: una sola fila a la altura de los ojos en cada pared lateral, con el mar al otro lado */}
      {[-M, M].map((X) =>
        OJOS_BUEY.map((s) => {
          const hacia = X < 0 ? 1 : -1
          const cx = SAL.fx + X * s
          const cy = SAL.fy - 12 * s
          const ry = 54 * s
          const rx = 34 * s
          const gx = cx + hacia * 5 * s
          return (
            <g key={`${X}-${s}`}>
              <ellipse cx={cx} cy={cy} rx={rx + 9 * s} ry={ry + 9 * s} fill="#f7f9fc" stroke="#b7c1cf" strokeWidth={2 * s} />
              <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#8f9bb0" />
              <ellipse cx={gx} cy={cy} rx={rx - 2 * s} ry={ry - 3 * s} fill="url(#mk-s-mar)" />
              <ellipse cx={gx} cy={cy} rx={rx - 2 * s} ry={ry - 3 * s} fill="none" stroke="rgba(0,0,0,.22)" strokeWidth={4 * s} />
              <path d={`M${gx - rx * 0.45} ${cy - ry * 0.5} q${rx * 0.25} ${-ry * 0.2} ${rx * 0.5} ${-ry * 0.12}`} stroke="rgba(255,255,255,.75)" strokeWidth={3 * s} fill="none" strokeLinecap="round" />
            </g>
          )
        }),
      )}

      {/* Barras de las que cuelga la pantalla */}
      {[-170, 170].map((x) => (
        <g key={x}>
          <rect x={SAL.fx + x - 5} y={0} width={10} height={70} fill="#2a303b" />
          <rect x={SAL.fx + x - 14} y={0} width={28} height={8} rx={2} fill="#1b1f27" />
        </g>
      ))}

      {/* Filas de mesas con bancos corridos, de la del fondo a la primera; las del fondo, algo veladas
          (con un velo plano encima, sin filtros) */}
      {FILAS.map((s, i) => (
        <g key={s}>
          {MESAS.map((x, j) => (
            <g key={x} transform={`translate(${SAL.fx + x * s} ${SAL.fy + SUELO * s}) scale(${s})`}>
              <use href="#mk-mesa" />
              {/* sentados en el banco del otro lado, de cara a nosotros: por delante de su respaldo */}
              {(i + j) % 2 === 0 && <use href="#mk-pasajero" x={-60} />}
              {(i + j) % 3 === 1 && <use href="#mk-pasajero" x={70} />}
              {i === FILAS.length - 1 && j === 1 && <use href="#mk-qr-mesa" x={60} y={-160} />}
            </g>
          ))}
          {s < 1 && (
            <rect
              x={SAL.fx - (SAL.w / 2) * s}
              y={SAL.fy + (SUELO - 300) * s}
              width={SAL.w * s}
              height={300 * s}
              fill="#e6eaf1"
              opacity={(1 - s) * 0.35}
            />
          )}
        </g>
      ))}
    </svg>
  )
}

/** Flecha amarilla de la pastilla «Este QR funciona» al QR de la tele (issue #39). Mide posiciones reales tras la entrada. */
function FlechaQR({ raiz, activa }: { raiz: React.RefObject<HTMLDivElement>; activa: boolean }) {
  const [d, setD] = useState<string | null>(null)
  const quieto = !!useReducedMotion()
  useLayoutEffect(() => {
    const medir = () => {
      const r = raiz.current
      const pill = r?.querySelector('.mk-pant .pr-pastilla')
      const qr = r?.querySelector('.mk-tv .der svg')
      if (!r || !pill || !qr) return
      const R = r.getBoundingClientRect()
      const k = R.width / r.offsetWidth || 1 // el lienzo está escalado
      const P = pill.getBoundingClientRect()
      const Q = qr.getBoundingClientRect()
      const x1 = (P.right - R.left) / k + 14
      const y1 = (P.top + P.height / 2 - R.top) / k
      const x2 = (Q.left - R.left) / k - 18
      const y2 = (Q.top + Q.height / 2 - R.top) / k
      setD(`M${x1} ${y1} C ${x1 + 220} ${y1}, ${x2 - 260} ${y2 + 40}, ${x2} ${y2}`)
    }
    medir()
    const t = window.setTimeout(medir, 800) // tras la animación de entrada
    window.addEventListener('resize', medir)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('resize', medir)
    }
  }, [raiz, activa])
  if (!d) return null
  return (
    <svg className="mk-flecha-qr" aria-hidden="true">
      <defs>
        <marker id="mk-punta" viewBox="0 0 12 12" refX="7" refY="6" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M1 1 L11 6 L1 11 Z" fill="var(--yellow, #ffcc00)" />
        </marker>
      </defs>
      <motion.path
        d={d}
        fill="none"
        stroke="var(--yellow, #ffcc00)"
        strokeWidth={7}
        strokeLinecap="round"
        markerEnd="url(#mk-punta)"
        initial={false}
        animate={{ pathLength: activa || quieto ? 1 : 0, opacity: activa || quieto ? 1 : 0 }}
        transition={{ duration: quieto ? 0 : 0.9, delay: quieto ? 0 : 0.9, ease: EASE }}
      />
    </svg>
  )
}

function SPantallas({ activa }: P) {
  const raiz = useRef<HTMLDivElement>(null)
  return (
    <div className="pr-slide mk mk-pant" ref={raiz}>
      <FlechaQR raiz={raiz} activa={activa} />
      <div className="mk-pant-grid">
        <div className="mk-pant-txt">
          <Rotulo>Pantallas a bordo · propuesta</Rotulo>
          <h2 className="pr-h2 mk-h2">
            Y en las pantallas <em>del salón</em>
          </h2>
          <p className="mk-lead">Un spot de 10 segundos en el circuito que ya gestiona Canal Mira, con el QR siempre a la vista.</p>
          <span className="pr-pastilla">Este QR funciona: escanéenlo</span>
        </div>
        <Entra i={0} className="mk-salon">
          <Salon />
          <div className="mk-tv">
            <STv activa={activa} />
            <span className="reflejo" />
          </div>
          <div className="mk-esc-et">
            <b>Pantalla del salón</b> Spot en bucle · maqueta
          </div>
        </Entra>
      </div>
      <Pie />
    </div>
  )
}

/* ================================================================== guion */
export const DIAPOS_MARKETING: Diapositiva[] = [
  {
    id: 'mk-plus',
    titulo: 'Marketing · Dentro de Fred. Olsen Plus',
    tema: 'clara',
    pasos: 2,
    tiempo: '10:50–11:20',
    notas: [
      '[+0:00] INTEGRACIÓN CON LA APP FRED. OLSEN PLUS. «La respuesta corta a su pregunta: sí. Y es donde mejor funciona.» Señalad el móvil: «Es una maqueta, no su app real: así lo vemos.»',
      `«Fred. Olsen Plus tiene ${miles(FO_OFICIAL.sociosPlus)} socios que ya llevan su app. Si FredOnBoard vive dentro, nadie tiene que descargar nada.»`,
      '(clic) «Carmen abre la app de siempre, toca la tarjeta y pide el desayuno con su franja de recogida.» (clic) «Y suma Plus Points con el pedido. Los puntos los calcula su sistema, no el nuestro.»',
      'Interacción pactada: «¿Quién tiene la app de Fred. Olsen en el móvil? Levanten la mano.» «Pues ya tendrían FredOnBoard.»',
      'Cuidado: en el piloto se entra por el portal wifi de On Board Club y el QR de la mesa; la app y Plus son el paso al escalar. Los 12 puntos son un ejemplo.',
    ],
    contenido: (c) => <SPlus {...c} />,
  },
  {
    id: 'mk-avisos',
    titulo: 'Marketing · Los avisos que ya envían',
    tema: 'oscura',
    pasos: 3,
    tiempo: '11:20–11:55',
    notas: [
      '[+0:30] LOS AVISOS. «No hace falta un canal nuevo: ya hablan con el pasajero varias veces antes de que suba al barco.» Señalad la línea de tiempo.',
      '(clic) «Al comprar el billete, el email de confirmación… con un bloque más: pide tu desayuno antes de embarcar.»',
      '(clic) «El día antes, el WhatsApp o el SMS del viaje, con una línea y un enlace corto.»',
      '(clic) «Y ya a bordo, la push de la app. Cuando el pedido está listo, otro aviso.» Esperad a que aparezca la segunda notificación.',
      'Interacción pactada: «¿Qué canal creen que convertirá más? Apuesten ahora; en el piloto lo sabremos.» Escuchad dos respuestas; la conversión por canal sale en la última diapositiva del bloque, la de KPIs.',
      'Si preguntan: el email de compra y el aviso previo existen según el equipo; en la web pública no consta el recordatorio ni el proveedor de envíos. No prometáis ninguno.',
    ],
    contenido: (c) => <SAvisos {...c} />,
  },
  {
    id: 'mk-carteleria',
    titulo: 'Marketing · Cartelería',
    tema: 'clara',
    pasos: 2,
    tiempo: '11:55–12:25',
    notas: [
      '[+1:05] CARTELERÍA. Leed el titular despacio: «Pide sin levantarte. Recoge sin colas.» «Una sola idea, repetida en cada sitio.»',
      '«El mupi, en la terminal de Santa Cruz, mientras se espera para embarcar. El QR es real: funciona.»',
      '(clic) «La tarjeta de mesa, en el salón, a la altura de los ojos de quien está sentado.» (clic) «Y el vinilo en la barra: un único sitio para recoger, para que no se forme otra cola.»',
      'Interacción pactada: «Si solo pudieran poner una de las tres, ¿cuál sería?» Escuchad. «Nosotros apostamos por la de mesa. El piloto mide los escaneos de cada una.»',
      'Son propuestas en maqueta, no fotos reales de la terminal ni del barco.',
    ],
    contenido: (c) => <SCarteleria {...c} />,
  },
  {
    id: 'mk-pantallas',
    titulo: 'Marketing · Pantallas a bordo',
    tema: 'oscura',
    pasos: 0,
    tiempo: '12:25–12:45',
    notas: [
      '[+1:35] PANTALLAS. «Y ya sentados en el salón, las pantallas, que ya gestiona Canal Mira.»',
      'Interacción pactada: «Este QR funciona. Si tienen el móvil a mano, escaneen la pantalla.» Dejad cinco segundos.',
      '«Un spot de 10 segundos en el circuito que ya existe, con las mismas piezas de la campaña: sin producción nueva.» Pasad a la siguiente.',
    ],
    contenido: (c) => <SPantallas {...c} />,
  },
  {
    id: 'mk-redes',
    titulo: 'Marketing · Redes',
    tema: 'oscura',
    pasos: 0,
    tiempo: '12:45–13:15',
    notas: [
      '[+1:55] REDES. «Y fuera del barco, en sus redes.» Dejad que el reel dé una vuelta completa (10 s) sin hablar encima.',
      '«Un reel corto para el joven y el residente digital, un carrusel que explica los tres pasos y LinkedIn para contar el talento canario.»',
      'Interacción pactada: «¿Quién lleva las redes? ¿Lo subirían tal cual?» Si dice que no: «Perfecto: dígannos qué cambiarían. Está hecho para que lo toquen ustedes.»',
      'Los likes, comentarios y textos son de ejemplo.',
    ],
    contenido: (c) => <SRedes {...c} />,
  },
  {
    id: 'mk-kpis',
    titulo: 'Marketing · KPIs',
    tema: 'clara',
    pasos: 2,
    tiempo: '13:15–13:50',
    notas: [
      '[+2:25] KPIs. «Para cerrar: cinco números para saber si funciona. No hay cifras inventadas: donde el plan del piloto no fija objetivo, lo fijaremos en el piloto.»',
      `Recorred las tarjetas de izquierda a derecha, una frase cada una: «Adopción: qué parte del pasaje pide por la app; objetivo, el ${num(META_ADOPCION)} %. Conversión por canal: de cada canal, cuántos acaban pidiendo. Venta por pasajero, app frente a barra y frente al Bañaderos, sacada de Ágora: hoy el ticket medio en barra es de ${eur(totales.ticketMedio, 2)}; objetivo, un ${num(META_VENTA)} % más que el Bañaderos. Repetición: quién vuelve a pedir en otra travesía. Y la valoración, con una sola pregunta en el email después del viaje; objetivo, ${num(META_VALORACION)} sobre 5.»`,
      `Señalad la franja de abajo: «¿Se acuerdan de la apuesta? Cuatro canales: el email de confirmación, el WhatsApp del día antes, el QR de la mesa y el portal wifi. ¿Cuál creen que convertirá más? Apuesten.» Pausa. (clic) «Lo sabremos desde el primer día de servicio: el ${fechaLarga(inicioServicio)}.»`,
      '(clic) «Y no es otro panel más que mirar: podemos volcarlo en su Analytics y en Looker Studio, junto a lo que ya miden de Ads y Meta.» Es una propuesta: la integración está por definir.',
    ],
    contenido: (c) => <SKpis {...c} />,
  },
]
