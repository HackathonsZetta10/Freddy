// «Vídeo» animado de FredOnBoard para la presentación web.
// Guion: una persona hace scroll → aparece el anuncio → zoom al móvil y al anuncio →
// zoom out: ya está en el puerto, pide, navega, recibe el aviso y recoge sin colas → cierre.
//
// Toda la animación cuelga de un reloj (`t`, en segundos) y de la línea de tiempo ESCENAS.
// Para ajustar tiempos basta con cambiar las duraciones de ESCENAS: los fotogramas clave
// de cada escena están expresados relativos al inicio de su escena (INI.*).
//
// Lienzo interno fijo de 1920×1080 que se escala al contenedor (16:9).

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  AnimatePresence,
  MotionConfig,
  motion,
  transform,
  easeInOut,
  easeOut,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import './anuncio-movil.css'

/* ───────────────────────── Línea de tiempo ───────────────────────── */

const ESCENAS = [
  { id: 'scroll', dur: 7 }, //  1. scroll por el feed
  { id: 'anuncio', dur: 6 }, // 2. frena y aparece el anuncio (story B7)
  { id: 'zoom', dur: 5 }, //    3. zoom al móvil, al anuncio y toque en «Pide ya»
  { id: 'pide', dur: 5 }, //    4a. zoom out: en el puerto, pide antes de embarcar
  { id: 'abordo', dur: 5 }, //  4b. a bordo, sin levantarse
  { id: 'aviso', dur: 5 }, //   4c. notificación «Tu pedido está listo»
  { id: 'recoge', dur: 5 }, //  4d. recoge en la barra con QR
  { id: 'cierre', dur: 5 }, //  5. marca y claim (se queda quieto)
] as const

type EscenaId = (typeof ESCENAS)[number]['id']

const INI = {} as Record<EscenaId, number>
let acumulado = 0
for (const e of ESCENAS) {
  INI[e.id] = acumulado
  acumulado += e.dur
}
const TOTAL = acumulado // 43 s

function indiceEscena(s: number) {
  let i = 0
  ESCENAS.forEach((e, k) => {
    if (s >= INI[e.id]) i = k
  })
  return i
}

// Rutas relativas a la base de Vite (`base: './'`). Con HashRouter el documento siempre es
// index.html, así que la ruta relativa resuelve igual que en el resto de la web.
const img = (n: string) => `campana/${n}.webp`
const logo = (n: string) => `logos/${n}`

const NAVY = '#0b3478'
const NAVY_OSC = '#071c45'
const AMARILLO = '#ffcc00'
const PIEL = '#f1c7a5'
const PELO = '#3a2a2a'

/* ───────────────────────── Geometría de la escena «casa» ───────────────────────── */

// Móvil grande (en coordenadas del lienzo 1920×1080)
const MOVIL = { x: 1210, y: 190, w: 340, h: 700 }
const PANTALLA = { x: MOVIL.x + 12, y: MOVIL.y + 12, w: MOVIL.w - 24, h: MOVIL.h - 24 } // 316×676
const CABECERA_FEED = 72 // barra de estado + cabecera de la app
const AD_ALTO = Math.round((PANTALLA.w * 16) / 9) // 562: imagen story 9:16 a todo el ancho
const AD_MARGEN = 21 // dónde se detiene el anuncio dentro del visor del feed
const POSTS = [220, 300, 180, 260, 320, 200, 280, 240, 300, 220] // alto de la «foto» de cada post
const AD_TOP = POSTS.reduce((a, h) => a + h + 92 + 14, 12) // 92 = cabecera + pie del post; 14 = hueco
const SCROLL_FIN = AD_TOP - AD_MARGEN
// Centro del anuncio una vez detenido, y escala para que llene el alto del lienzo
const AD_CX = PANTALLA.x + PANTALLA.w / 2
const AD_CY = PANTALLA.y + CABECERA_FEED + AD_MARGEN + AD_ALTO / 2
const ZOOM_MOVIL = 1.25
const ZOOM_AD = 1082 / AD_ALTO

const A0 = INI.anuncio
const Z0 = INI.zoom

// Interpoladores (función t → valor). `transform` de framer-motion limita fuera de rango.
const fScroll = transform(
  [0, 0.9, 2.6, 3.2, 5.2, 5.7, A0 + 0.2, A0 + 2.4],
  [0, 0, 0.3, 0.34, 0.66, 0.7, 0.86, 1],
  { ease: [easeInOut, easeInOut, easeOut, easeInOut, easeOut, easeInOut, easeOut] },
)
const fDedoY = transform([0.9, 2.6, 2.75, 3.2, 5.2, 5.35, 5.7, 7.2], [0, -220, 0, 0, -220, 0, 0, -220])
const fDedoO = transform(
  [0.8, 1.0, 2.4, 2.7, 3.1, 3.3, 5.0, 5.3, 5.6, 5.8, 7.0, 7.3],
  [0, 0.55, 0.55, 0, 0, 0.55, 0.55, 0, 0, 0.55, 0.55, 0],
)
const fCamS = transform([Z0, Z0 + 1.4, Z0 + 1.7, Z0 + 3.0], [1, ZOOM_MOVIL, ZOOM_MOVIL, ZOOM_AD], { ease: easeInOut })
const fCamX = transform([Z0, Z0 + 1.4], [960, AD_CX], { ease: easeInOut })
const fCamY = transform([Z0, Z0 + 1.4, Z0 + 1.7, Z0 + 3.0], [540, 540, 540, AD_CY], { ease: easeInOut })
const fSala = transform([Z0 + 0.2, Z0 + 2.6], [1, 0])
const fStory2 = transform([A0 + 3.2, A0 + 3.6], [0, 1])
const fStory3 = transform([Z0 + 1.5, Z0 + 1.9], [0, 1])
const fBarra1 = transform([A0 + 2.4, A0 + 3.4], [0, 1])
const fBarra2 = transform([A0 + 3.4, Z0 + 1.7], [0, 1])
const fBarra3 = transform([Z0 + 1.7, Z0 + 5], [0, 1])
const fToqueS = transform([Z0 + 3.5, Z0 + 4.3], [0.3, 1.8])
const fToqueO = transform([Z0 + 3.45, Z0 + 3.55, Z0 + 4.3], [0, 0.75, 0])
const fYemaO = transform([Z0 + 3.0, Z0 + 3.3, Z0 + 3.9, Z0 + 4.2], [0, 0.9, 0.9, 0])
const fYemaS = transform([Z0 + 3.25, Z0 + 3.5, Z0 + 3.7], [1.2, 0.85, 1])
const fBotonS = transform([Z0 + 3.45, Z0 + 3.6, Z0 + 3.8], [1, 0.92, 1])
const fAdPlano = transform([Z0, Z0 + 0.8], [0, 1]) // solo con movimiento reducido
const fFeedReducido = transform([A0 - 0.4, A0 - 0.1, A0 + 0.1, A0 + 0.4], [1, 0, 0, 1])
const fRuta = transform([INI.pide + 0.8, INI.cierre - 0.4], [0, 1], { ease: easeInOut })

/* ───────────────────────── Componente principal ───────────────────────── */

export default function AnuncioMovil({ activo }: { activo: boolean }) {
  const reduce = useReducedMotion() ?? false
  const raiz = useRef<HTMLDivElement>(null)
  const [k, setK] = useState(0)
  const t = useMotionValue(0)
  const [escena, setEscena] = useState(0)
  const [ciclo, setCiclo] = useState(0)

  // Escala del lienzo 1920×1080 al contenedor
  useEffect(() => {
    const el = raiz.current
    if (!el) return
    const medir = (w: number, h: number) => setK(Math.min(w / 1920, h / 1080))
    medir(el.clientWidth, el.clientHeight)
    const ro = new ResizeObserver(([e]) => medir(e.contentRect.width, e.contentRect.height))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Reloj: arranca desde 0 al activarse (o al repetir); se para y reinicia al desactivarse
  useEffect(() => {
    t.set(0)
    setEscena(0)
    if (!activo) return
    let raf = 0
    const t0 = performance.now()
    const tick = (ahora: number) => {
      const s = Math.min((ahora - t0) / 1000, TOTAL)
      t.set(s)
      const i = indiceEscena(s)
      setEscena((prev) => (prev === i ? prev : i))
      if (s < TOTAL) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [activo, ciclo, t])

  const id = ESCENAS[escena].id
  const grupo = escena < 3 ? 'casa' : id === 'cierre' ? 'cierre' : 'viaje'

  // La capa saliente se queda debajo, opaca, hasta que la entrante termina su fundido
  const salida = { opacity: 0, transition: { delay: 0.9, duration: 0.01 } }

  return (
    <MotionConfig reducedMotion="user">
      <section ref={raiz} className="am-raiz" aria-label="Anuncio animado de FredOnBoard">
        <p className="am-sr">
          Una persona hace scroll en su móvil y le aparece un anuncio de FredOnBoard. Pide el desayuno antes de
          embarcar en el Bajamar Express, viaja sentada sin levantarse, el móvil le avisa cuando está listo y lo recoge
          en la barra sin colas. Pide sin levantarte. Recoge sin colas.
        </p>
        <div
          className="am-escenario"
          aria-hidden="true"
          style={{ transform: `translate(-50%, -50%) scale(${k})`, visibility: k ? 'visible' : 'hidden' }}
        >
          <div key={`${ciclo}-${activo ? 1 : 0}`} className="am-capa">
            <AnimatePresence>
              {grupo === 'casa' && (
                <motion.div key="casa" className="am-capa" style={{ zIndex: 1 }} exit={salida}>
                  <Casa t={t} reduce={reduce} />
                </motion.div>
              )}
              {grupo === 'viaje' && (
                <motion.div
                  key="viaje"
                  className="am-capa"
                  style={{ zIndex: 2 }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={salida}
                  transition={{ duration: 0.8 }}
                >
                  <Viaje id={id} t={t} reduce={reduce} />
                </motion.div>
              )}
              {grupo === 'cierre' && (
                <motion.div
                  key="cierre"
                  className="am-capa"
                  style={{ zIndex: 3 }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.8 }}
                >
                  <Cierre />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            className="am-repetir"
            aria-label="Repetir animación"
            title="Repetir"
            onClick={(e) => {
              e.stopPropagation()
              setCiclo((c) => c + 1)
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            ⟲
          </button>
        </div>
      </section>
    </MotionConfig>
  )
}

/* ───────────────────────── Escenas 1–3: casa, feed, anuncio, zoom ───────────────────────── */

function Casa({ t, reduce }: { t: MotionValue<number>; reduce: boolean }) {
  const scrollY = useTransform(t, (v) => -SCROLL_FIN * (reduce ? (v < A0 ? 0 : 1) : fScroll(v)))
  // Con movimiento reducido el salto del feed se disimula con un fundido
  const feedO = useTransform(t, (v) => (reduce ? fFeedReducido(v) : 1))
  const camS = useTransform(t, (v) => (reduce ? 1 : fCamS(v)))
  const camX = useTransform(t, (v) => (reduce ? 0 : 960 - fCamS(v) * fCamX(v)))
  const camY = useTransform(t, (v) => (reduce ? 0 : 540 - fCamS(v) * fCamY(v)))
  const salaO = useTransform(t, (v) => (reduce ? 1 : fSala(v)))
  const planoO = useTransform(t, (v) => (reduce ? fAdPlano(v) : 0))

  return (
    <div className="am-capa am-casa">
      <motion.div className="am-mundo" style={{ x: camX, y: camY, scale: camS, originX: 0, originY: 0 }}>
        <motion.div className="am-capa" style={{ opacity: salaO }}>
          <Salon />
          <Persona pose="sofa" style={{ left: 560 - 130, top: 435, width: 300 }} />
        </motion.div>
        <Movil x={MOVIL.x} y={MOVIL.y} w={MOVIL.w} h={MOVIL.h}>
          <BarraEstado hora="07:12" />
          <div className="am-feed-cab">
            <i className="am-feed-logo" />
            <span />
            <i className="am-feed-ico" />
            <i className="am-feed-ico" />
          </div>
          <div className="am-feed-visor">
            <motion.div className="am-feed" style={{ y: scrollY, opacity: feedO }}>
              {POSTS.map((h, i) => (
                <Post key={i} alto={h} i={i} />
              ))}
              <AnuncioFeed t={t} reduce={reduce} />
              <Post alto={260} i={3} />
              <Post alto={220} i={6} />
            </motion.div>
            <Dedo t={t} reduce={reduce} />
          </div>
        </Movil>
      </motion.div>

      {/* Movimiento reducido: el anuncio a pantalla completa aparece por fundido, sin zoom */}
      {reduce && (
        <motion.div className="am-capa am-ad-plano" style={{ opacity: planoO }}>
          <img src={img('B7-story-v1-1')} alt="" />
          <span className="am-ad-cta am-ad-cta-plano">Pide ya ›</span>
        </motion.div>
      )}
    </div>
  )
}

function Dedo({ t, reduce }: { t: MotionValue<number>; reduce: boolean }) {
  const y = useTransform(t, fDedoY)
  const opacity = useTransform(t, (v) => (reduce ? 0 : fDedoO(v)))
  return <motion.i className="am-dedo" style={{ y, opacity }} />
}

function AnuncioFeed({ t, reduce }: { t: MotionValue<number>; reduce: boolean }) {
  const o2 = useTransform(t, fStory2)
  const o3 = useTransform(t, fStory3)
  const b1 = useTransform(t, fBarra1)
  const b2 = useTransform(t, fBarra2)
  const b3 = useTransform(t, fBarra3)
  const toqueS = useTransform(t, fToqueS)
  const toqueO = useTransform(t, (v) => (reduce ? 0 : fToqueO(v)))
  const yemaO = useTransform(t, (v) => (reduce ? 0 : fYemaO(v)))
  const yemaS = useTransform(t, fYemaS)
  const botonS = useTransform(t, (v) => (reduce ? 1 : fBotonS(v)))

  return (
    <div className="am-ad" style={{ height: AD_ALTO }}>
      <img src={img('B7-story-v1-1')} alt="" />
      <motion.img src={img('B7-story-v1-2')} alt="" style={{ opacity: o2 }} />
      <motion.img src={img('B7-story-v1-3')} alt="" style={{ opacity: o3 }} />
      <div className="am-ad-barras">
        {[b1, b2, b3].map((b, i) => (
          <span key={i}>
            <motion.i style={{ scaleX: b }} />
          </span>
        ))}
      </div>
      <div className="am-ad-cab">
        <i>F</i>
        <b>FredOnBoard</b>
        <small>Patrocinado</small>
      </div>
      <motion.span className="am-ad-cta" style={{ scale: botonS }}>
        Pide ya ›
      </motion.span>
      <div className="am-toque">
        <motion.i className="am-toque-onda" style={{ scale: toqueS, opacity: toqueO }} />
        <motion.i className="am-toque-yema" style={{ scale: yemaS, opacity: yemaO }} />
      </div>
    </div>
  )
}

const TONOS = ['#dfe7f3', '#f2e4d4', '#dcece4', '#e8e0f2', '#f5edcf', '#e3eef8', '#f1dede', '#e1e9e1', '#ece6da', '#dde5ef']
const AVATARES = ['#9db4dc', '#e8b98f', '#9fcbb4', '#c2b2e0', '#e6cf7d']

function Post({ alto, i }: { alto: number; i: number }) {
  return (
    <div className="am-post">
      <div className="am-post-cab">
        <i style={{ background: AVATARES[i % AVATARES.length] }} />
        <span>
          <b style={{ width: 80 + ((i * 37) % 70) }} />
          <s />
        </span>
      </div>
      <div className="am-post-img" style={{ height: alto, background: TONOS[i % TONOS.length] }}>
        <svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMax slice">
          <circle cx={70 + ((i * 53) % 160)} cy={60} r={26} fill="rgba(255,255,255,.65)" />
          <path d="M0 200 L0 150 Q60 100 120 140 T240 120 T300 130 L300 200 Z" fill="rgba(11,52,120,.08)" />
          <path d="M0 200 L0 175 Q90 140 170 170 T300 165 L300 200 Z" fill="rgba(11,52,120,.07)" />
        </svg>
      </div>
      <div className="am-post-pie">
        <i />
        <i />
        <i />
      </div>
    </div>
  )
}

function BarraEstado({ hora, claro = false }: { hora: string; claro?: boolean }) {
  return (
    <div className={`am-estado${claro ? ' am-estado-claro' : ''}`}>
      <span>{hora}</span>
      <span className="am-estado-ico">
        <i />
        <i />
        <i />
      </span>
    </div>
  )
}

function Movil({
  x,
  y,
  w,
  h,
  children,
}: {
  x: number
  y: number
  w: number
  h: number
  children: ReactNode
}) {
  return (
    <div className="am-movil" style={{ left: x, top: y, width: w, height: h }}>
      <div className="am-movil-pantalla">{children}</div>
      <i className="am-movil-isla" />
    </div>
  )
}

/** Salón de casa, de madrugada: ventana con luna, reloj, lámpara y sofá azul. */
function Salon() {
  const uid = useId().replace(/:/g, '')
  return (
    <svg className="am-capa" viewBox="0 0 1920 1080">
      <defs>
        <linearGradient id={`${uid}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d2a5c" />
          <stop offset="1" stopColor="#123672" />
        </linearGradient>
        <linearGradient id={`${uid}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f2c63" />
          <stop offset="1" stopColor="#3a68b0" />
        </linearGradient>
        <radialGradient id={`${uid}l`}>
          <stop offset="0" stopColor="#ffe27a" stopOpacity=".35" />
          <stop offset="1" stopColor="#ffe27a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1920" height="1080" fill={`url(#${uid}p)`} />
      {/* luz de la lámpara */}
      <circle cx="1080" cy="470" r="330" fill={`url(#${uid}l)`} />
      {/* ventana */}
      <rect x="170" y="140" width="360" height="330" rx="18" fill={`url(#${uid}c)`} />
      <circle cx="430" cy="225" r="44" fill="#fff6d6" />
      <circle cx="452" cy="210" r="40" fill="#163a78" />
      {[
        [230, 200],
        [300, 250],
        [260, 320],
        [360, 190],
        [480, 330],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 2 ? 3 : 4} fill="#fff" opacity=".8" />
      ))}
      <path d="M170 410 Q260 370 350 400 T530 390 V470 H170 Z" fill="#244c8f" opacity=".7" />
      <rect x="170" y="140" width="360" height="330" rx="18" fill="none" stroke="#cfe0f5" strokeWidth="14" />
      <path d="M350 140 V470 M170 305 H530" stroke="#cfe0f5" strokeWidth="10" />
      <rect x="150" y="470" width="400" height="18" rx="9" fill="#cfe0f5" />
      {/* reloj 07:10 */}
      <circle cx="770" cy="250" r="50" fill="#f4f7fc" stroke={AMARILLO} strokeWidth="8" />
      <path d="M770 250 L770 214 M770 250 L742 266" stroke={NAVY} strokeWidth="7" strokeLinecap="round" />
      {/* lámpara */}
      <ellipse cx="1080" cy="872" rx="60" ry="12" fill="#0a2149" />
      <path d="M1080 870 V440" stroke="#cfe0f5" strokeWidth="8" />
      <path d="M1020 360 H1140 L1170 445 H990 Z" fill="#ffd84d" />
      {/* suelo y alfombra */}
      <rect y="870" width="1920" height="210" fill="#0a2149" />
      <ellipse cx="590" cy="950" rx="430" ry="46" fill="#163a78" />
      {/* sofá */}
      <rect x="200" y="520" width="760" height="220" rx="50" fill="#2f5fb3" />
      <rect x="180" y="700" width="800" height="130" rx="32" fill="#3a6cc4" />
      <rect x="140" y="630" width="120" height="230" rx="44" fill="#2a56a3" />
      <rect x="920" y="630" width="120" height="230" rx="44" fill="#2a56a3" />
      <rect x="230" y="560" width="170" height="130" rx="34" fill="#9db4dc" transform="rotate(-8 315 625)" />
      <rect x="200" y="858" width="26" height="18" rx="4" fill="#06132c" />
      <rect x="934" y="858" width="26" height="18" rx="4" fill="#06132c" />
      {/* hilo que une su móvil con la pantalla grande */}
      <path
        d="M600 612 C 820 520, 1000 600, 1196 540"
        fill="none"
        stroke={AMARILLO}
        strokeWidth="4"
        strokeDasharray="2 14"
        strokeLinecap="round"
        opacity=".55"
      />
    </svg>
  )
}

/* ───────────────────────── Persona ───────────────────────── */

type Pose = 'sofa' | 'pie' | 'asiento' | 'barra' | 'barista'

function Persona({
  pose,
  style,
  jersey = AMARILLO,
}: {
  pose: Pose
  style?: CSSProperties
  jersey?: string
}) {
  const sentada = pose === 'sofa' || pose === 'asiento'
  const brazos = pose === 'sofa' || pose === 'pie' ? 'movil' : pose === 'barra' ? 'extendido' : 'reposo'
  const mira = brazos === 'movil' ? 4 : 0
  const pantalon = '#1d3f80'
  const manga = { stroke: jersey, strokeWidth: 22, strokeLinecap: 'round' as const, fill: 'none' }
  return (
    <svg className="am-abs" viewBox="0 0 300 470" style={style}>
      {/* piernas */}
      {sentada ? (
        <g fill={pantalon}>
          <path d="M74 258 H186 Q196 258 196 270 L198 320 H62 L64 270 Q64 258 74 258 Z" />
          <rect x="70" y="300" width="44" height="120" rx="16" />
          <rect x="146" y="300" width="44" height="120" rx="16" />
          <ellipse cx="90" cy="424" rx="28" ry="12" fill="#14213d" />
          <ellipse cx="170" cy="424" rx="28" ry="12" fill="#14213d" />
        </g>
      ) : (
        <g fill={pantalon}>
          <rect x="86" y="258" width="42" height="176" rx="16" />
          <rect x="132" y="258" width="42" height="176" rx="16" />
          <ellipse cx="104" cy="438" rx="28" ry="12" fill="#14213d" />
          <ellipse cx="156" cy="438" rx="28" ry="12" fill="#14213d" />
        </g>
      )}
      {/* cuello y torso */}
      <rect x="120" y="98" width="20" height="26" rx="6" fill={PIEL} />
      <path d="M80 150 Q82 118 130 116 Q178 118 180 150 L188 272 Q130 284 72 272 Z" fill={jersey} />
      <path d="M112 118 Q130 132 148 118" fill="none" stroke="rgba(0,0,0,.12)" strokeWidth="4" />
      <path d="M76 262 Q130 274 184 262" fill="none" stroke="rgba(0,0,0,.1)" strokeWidth="5" />
      {pose === 'barista' && (
        <g>
          <path d="M100 160 H160 L168 282 Q130 290 92 282 Z" fill={NAVY} />
          <path d="M100 160 L118 124 M160 160 L142 124" stroke={NAVY} strokeWidth="5" />
        </g>
      )}
      {/* brazos */}
      {brazos === 'movil' && (
        <g>
          <path d="M86 150 Q64 200 84 236 Q100 226 118 206" {...manga} />
          <path d="M174 150 Q196 200 176 236 Q160 226 142 206" {...manga} />
          <circle cx="130" cy="194" r="44" fill="#bfe0ff" opacity=".18" />
          <rect x="113" y="166" width="34" height="54" rx="7" fill={NAVY} />
          <rect x="116" y="170" width="28" height="46" rx="4" fill="#cfe6ff" />
          <circle cx="118" cy="206" r="11" fill={PIEL} />
          <circle cx="142" cy="206" r="11" fill={PIEL} />
        </g>
      )}
      {brazos === 'reposo' && sentada && (
        <g>
          <path d="M86 150 Q70 210 98 262" {...manga} />
          <path d="M174 150 Q190 210 162 262" {...manga} />
          <rect x="112" y="252" width="36" height="22" rx="5" fill={NAVY} transform="rotate(-8 130 263)" />
          <circle cx="102" cy="264" r="11" fill={PIEL} />
          <circle cx="158" cy="264" r="11" fill={PIEL} />
        </g>
      )}
      {brazos === 'reposo' && !sentada && (
        <g>
          <path d="M86 150 Q70 210 76 266" {...manga} />
          <path d="M174 150 Q190 210 184 266" {...manga} />
          <circle cx="76" cy="270" r="11" fill={PIEL} />
          <circle cx="184" cy="270" r="11" fill={PIEL} />
        </g>
      )}
      {brazos === 'extendido' && (
        <g>
          <path d="M86 150 Q70 210 76 266" {...manga} />
          <circle cx="76" cy="270" r="11" fill={PIEL} />
          <path d="M174 150 Q214 176 254 172" {...manga} />
          <rect x="250" y="124" width="34" height="56" rx="7" fill={NAVY} />
          <rect x="253" y="128" width="28" height="48" rx="4" fill="#fff" />
          <rect x="258" y="138" width="18" height="18" fill="none" stroke={NAVY} strokeWidth="3" />
          <circle cx="258" cy="172" r="11" fill={PIEL} />
        </g>
      )}
      {/* cabeza */}
      <circle cx="130" cy="72" r="38" fill={PIEL} />
      {pose === 'barista' ? (
        <g>
          <path d="M94 66 Q94 34 130 34 Q166 34 166 66 Q150 52 130 52 Q110 52 94 66 Z" fill="#5a3b2a" />
          <path d="M92 50 Q130 22 168 50 L170 58 Q130 40 90 58 Z" fill={NAVY} />
        </g>
      ) : (
        <g fill={PELO}>
          <path d="M92 76 Q88 30 130 30 Q172 30 170 78 Q162 52 130 50 Q104 52 92 76 Z" />
          <circle cx="162" cy="36" r="16" />
        </g>
      )}
      <circle cx="116" cy={74 + mira} r="3.8" fill="#1d2a44" />
      <circle cx="144" cy={74 + mira} r="3.8" fill="#1d2a44" />
      <circle cx="108" cy="88" r="6" fill="#f29a8b" opacity=".45" />
      <circle cx="152" cy="88" r="6" fill="#f29a8b" opacity=".45" />
      <path d="M121 93 Q130 100 139 93" fill="none" stroke="#1d2a44" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/* ───────────────────────── Elementos compartidos ───────────────────────── */

function ondas(periodo: number, amp: number, y0: number, ancho = 3840) {
  let d = `M0 ${y0}`
  for (let x = 0; x < ancho; x += periodo) d += ` q${periodo / 4} ${-amp} ${periodo / 2} 0 t${periodo / 2} 0`
  return d
}

/** Mar con borde ondulado y líneas de olas que se desplazan (CSS, solo transform). */
function Mar({ top, color = NAVY, lineas = '#3d6fc0' }: { top: number; color?: string; lineas?: string }) {
  const alto = 1080 - top + 20
  return (
    <div className="am-abs am-mar" style={{ top: top - 18, height: alto }}>
      <svg className="am-deriva" style={{ '--dur': '14s' } as CSSProperties} width="3840" height={alto}>
        <path d={`${ondas(320, 12, 18)} V${alto} H0 Z`} fill={color} />
      </svg>
      {[
        [70, 240, '9s'],
        [150, 480, '13s'],
        [250, 320, '11s'],
      ].map(([y, p, d], i) => (
        <svg
          key={i}
          className="am-deriva am-abs"
          style={{ top: 0, left: 0, '--dur': d } as CSSProperties}
          width="3840"
          height={alto}
        >
          <path d={ondas(p as number, 6, y as number)} fill="none" stroke={lineas} strokeWidth="5" strokeLinecap="round" opacity=".7" />
        </svg>
      ))}
    </div>
  )
}

function Ferry({ style }: { style?: CSSProperties }) {
  return (
    <svg className="am-abs" viewBox="0 0 620 210" style={style}>
      <path d="M396 4 V22" stroke={NAVY} strokeWidth="4" />
      <path d="M398 4 H422 L416 12 L422 20 H398 Z" fill={AMARILLO} />
      <path d="M170 22 H400 L440 64 H140 Z" fill="#eef3fb" />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={196 + i * 42} y="36" width="30" height="16" rx="5" fill={NAVY} opacity=".85" />
      ))}
      <path d="M70 62 H500 L560 124 H40 Z" fill="#fff" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect key={i} x={108 + i * 50} y="80" width="36" height="22" rx="7" fill={NAVY} />
      ))}
      <path d="M12 122 H608 L556 192 H58 Z" fill="#fff" />
      <path d="M26 142 H594 L584 156 H36 Z" fill={NAVY} />
      <path d="M40 164 H578 L574 171 H44 Z" fill={AMARILLO} />
      <text x="300" y="186" fontSize="13" fontWeight="700" fill={NAVY} textAnchor="middle" letterSpacing="2">
        BAJAMAR EXPRESS
      </text>
    </svg>
  )
}

function CafeIcono({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 60 70" width={size} height={size * (70 / 60)}>
      <path d="M22 13 q-4-5 0-10 M30 13 q-4-5 0-10 M38 13 q-4-5 0-10" stroke="#9db4dc" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M18 22 H42 L41.5 30 H18.5 Z" fill="#e7cfae" />
      <path d="M18.5 30 H41.5 L40.6 42 H19.4 Z" fill="#6b3f22" />
      <path d="M19.4 42 H40.6 L40 56 H20 Z" fill="#f5e7c4" />
      <path d="M17 18 H43 L40 58 H20 Z" fill="none" stroke={NAVY} strokeWidth="3" strokeLinejoin="round" />
      <ellipse cx="30" cy="61" rx="22" ry="5" fill="none" stroke={NAVY} strokeWidth="3" />
    </svg>
  )
}

function BocadilloIcono({ size = 56 }: { size?: number }) {
  return (
    <svg viewBox="0 0 80 50" width={size} height={size * (50 / 80)}>
      <path d="M8 30 Q40 40 72 30 L70 36 Q40 46 10 36 Z" fill="#7cc46b" />
      <path d="M9 27 Q40 36 71 27 L71 32 Q40 41 9 32 Z" fill="#f2a0a0" />
      <path d="M6 26 Q6 10 40 10 Q74 10 74 26 Q40 34 6 26 Z" fill="#e8b26a" stroke={NAVY} strokeWidth="3" strokeLinejoin="round" />
      <path d="M8 38 Q40 48 72 38 Q72 44 40 46 Q8 44 8 38 Z" fill="#e8b26a" stroke={NAVY} strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 16 l6 6 M38 14 l6 6 M52 16 l6 6" stroke="#c98d45" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

function qrMatriz(n = 25) {
  let s = 20250611
  const r = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff
  }
  const m = Array.from({ length: n }, () => Array.from({ length: n }, () => r() > 0.5))
  const buscador = (x0: number, y0: number) => {
    for (let y = -1; y <= 7; y++)
      for (let x = -1; x <= 7; x++) {
        const yy = y0 + y
        const xx = x0 + x
        if (yy < 0 || xx < 0 || yy >= n || xx >= n) continue
        const dentro = x >= 0 && x <= 6 && y >= 0 && y <= 6
        const borde = x === 0 || x === 6 || y === 0 || y === 6
        const centro = x >= 2 && x <= 4 && y >= 2 && y <= 4
        m[yy][xx] = dentro && (borde || centro)
      }
  }
  buscador(0, 0)
  buscador(n - 7, 0)
  buscador(0, n - 7)
  return m
}
const QR = qrMatriz()

function Qr({ size }: { size: number }) {
  return (
    <svg viewBox={`-1 -1 ${QR.length + 2} ${QR.length + 2}`} width={size} height={size} shapeRendering="crispEdges">
      <rect x="-1" y="-1" width={QR.length + 2} height={QR.length + 2} fill="#fff" />
      {QR.flatMap((fila, y) => fila.map((v, x) => (v ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={NAVY_OSC} /> : null)))}
    </svg>
  )
}

/* ───────────────────────── Escena 4: el viaje ───────────────────────── */

const ROTULOS: Partial<Record<EscenaId, string>> = {
  pide: 'Pide el desayuno antes de embarcar',
  abordo: 'A bordo, sin levantarse',
  aviso: 'Te avisa cuando está listo',
  recoge: 'Recoge sin colas',
}
const ORDEN_VINETAS: EscenaId[] = ['pide', 'abordo', 'aviso', 'recoge']

function Viaje({ id, t, reduce }: { id: EscenaId; t: MotionValue<number>; reduce: boolean }) {
  const n = ORDEN_VINETAS.indexOf(id)
  return (
    <div className="am-capa am-viaje">
      <AnimatePresence>
        <motion.div
          key={id}
          className="am-capa"
          style={{ zIndex: n + 1 }}
          initial={{ opacity: n === 0 ? 1 : 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { delay: 0.8, duration: 0.01 } }}
          transition={{ duration: 0.7 }}
        >
          {id === 'pide' && <VinetaPide reduce={reduce} />}
          {id === 'abordo' && <VinetaAbordo />}
          {id === 'aviso' && <VinetaAviso />}
          {id === 'recoge' && <VinetaRecoge />}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence mode="wait">
        <motion.div
          key={id}
          className="am-rotulo"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0, transition: { delay: n === 0 ? 1.9 : 0.35, duration: 0.6, ease: [0.22, 1, 0.36, 1] } }}
          exit={{ opacity: 0, y: -12, transition: { duration: 0.3 } }}
        >
          <small>{n + 1} / 4</small>
          {ROTULOS[id]}
        </motion.div>
      </AnimatePresence>

      <BarraRuta t={t} />
    </div>
  )
}

const PISTA = 760

function BarraRuta({ t }: { t: MotionValue<number> }) {
  const prog = useTransform(t, fRuta)
  const barcoX = useTransform(prog, (p) => p * PISTA)
  return (
    <motion.div
      className="am-ruta"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.6, duration: 0.6 }}
    >
      <span>Santa Cruz de Tenerife</span>
      <div className="am-ruta-pista" style={{ width: PISTA }}>
        <motion.i className="am-ruta-hecho" style={{ scaleX: prog }} />
        <motion.div className="am-ruta-barco" style={{ x: barcoX }}>
          <Ferry style={{ position: 'static', width: 64, height: 22 }} />
        </motion.div>
      </div>
      <span>Agaete</span>
    </motion.div>
  )
}

/** 4a. En el puerto, con el ferry atracado: pide en el móvil (aquí arranca el zoom out). */
function VinetaPide({ reduce }: { reduce: boolean }) {
  const uid = useId().replace(/:/g, '')
  const tel = { x: 640, y: 250, w: 290, h: 590 }
  const cx = tel.x + tel.w / 2
  const cy = tel.y + tel.h / 2
  const entra = (delay: number) => ({
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { delay, duration: 0.45, ease: [0.22, 1, 0.36, 1] },
  })
  return (
    <motion.div
      className="am-capa"
      style={{ transformOrigin: `${cx}px ${cy}px` }}
      initial={{ scale: reduce ? 1 : 1.75 }}
      animate={{ scale: 1 }}
      transition={{ duration: 2.6, ease: [0.65, 0, 0.35, 1], delay: 0.15 }}
    >
      <svg className="am-capa" viewBox="0 0 1920 1080">
        <defs>
          <linearGradient id={`${uid}s`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a9d4f7" />
            <stop offset="1" stopColor="#eaf4ff" />
          </linearGradient>
        </defs>
        <rect width="1920" height="1080" fill={`url(#${uid}s)`} />
        <circle cx="1620" cy="190" r="70" fill="#fff4c2" />
        {/* montañas (como en la campaña) */}
        <path d="M900 760 L1250 420 L1300 440 L1340 410 L1720 760 Z" fill="#c8d8ee" />
        <path d="M1258 420 L1300 440 L1340 410 L1312 380 Z" fill="#fff" />
        <path d="M1500 760 L1760 560 L1920 660 V760 Z" fill="#d6e2f2" />
      </svg>
      <Mar top={740} />
      <Ferry style={{ left: 940, top: 470, width: 900 }} />
      {/* muelle */}
      <svg className="am-capa" viewBox="0 0 1920 1080">
        <path d="M980 720 L1060 640" stroke="#7f97c0" strokeWidth="12" strokeLinecap="round" />
        <rect x="0" y="700" width="1000" height="34" fill="#b9c9e2" />
        <rect x="0" y="734" width="1000" height="80" fill="#8ea6cc" />
        {[180, 520, 860].map((x) => (
          <rect key={x} x={x} y="676" width="26" height="30" rx="8" fill={NAVY} />
        ))}
        <rect x="90" y="470" width="10" height="232" fill={NAVY} />
        <rect x="40" y="430" width="230" height="64" rx="12" fill={NAVY} />
        <text x="155" y="470" fontSize="24" fontWeight="700" fill="#fff" textAnchor="middle">
          Embarque
        </text>
      </svg>
      <Persona pose="pie" style={{ left: 380 - 113, top: 712 - 381, width: 260 }} />
      <svg className="am-capa" viewBox="0 0 1920 1080">
        <path d="M400 500 C 480 450, 560 470, 628 500" fill="none" stroke={NAVY} strokeWidth="4" strokeDasharray="2 12" strokeLinecap="round" opacity=".45" />
      </svg>

      <Movil {...tel}>
        <BarraEstado hora="07:40" />
        <div className="am-app">
          <div className="am-app-top">
            <b>FredOnBoard</b>
            <small>Bajamar Express · Santa Cruz → Agaete</small>
          </div>
          <div className="am-app-tit">Tu desayuno</div>
          <motion.div className="am-app-item" {...entra(0.6)}>
            <CafeIcono size={34} />
            <span>Café con leche canaria</span>
            <b>×1</b>
          </motion.div>
          <motion.div className="am-app-item" {...entra(1.0)}>
            <BocadilloIcono size={40} />
            <span>Bocadillo de jamón y queso</span>
            <b>×1</b>
          </motion.div>
          <motion.div className="am-app-hora" {...entra(1.6)}>
            Recogida <b>08:15</b>
          </motion.div>
          <motion.div
            className="am-app-pagado"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 2.4, type: 'spring', stiffness: 380, damping: 18 }}
          >
            ✓ Pagado
          </motion.div>
          <motion.div className="am-app-cod" {...entra(2.8)}>
            Tu código <b>B-27</b>
          </motion.div>
        </div>
      </Movil>
    </motion.div>
  )
}

/** Interior del salón del barco con ventanas al mar (el horizonte se balancea). */
function SalonBarco() {
  const uid = useId().replace(/:/g, '')
  const ventanas = [180, 720, 1260]
  return (
    <svg className="am-capa" viewBox="0 0 1920 1080">
      <defs>
        <linearGradient id={`${uid}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fc6f3" />
          <stop offset="1" stopColor="#e3f1ff" />
        </linearGradient>
        <clipPath id={`${uid}v`}>
          {ventanas.map((x) => (
            <rect key={x} x={x} y="150" width="480" height="330" rx="70" />
          ))}
        </clipPath>
      </defs>
      <rect width="1920" height="1080" fill="#e9f0fa" />
      <g clipPath={`url(#${uid}v)`}>
        <rect width="1920" height="600" fill={`url(#${uid}s)`} />
        <g className="am-balanceo">
          <g className="am-deriva" style={{ '--dur': '40s' } as CSSProperties}>
            {[0, 1920].map((dx) => (
              <path
                key={dx}
                transform={`translate(${dx} 0)`}
                d="M260 390 Q480 250 700 300 Q840 236 1040 330 Q1160 310 1300 390 Z"
                fill="#b6c9e6"
              />
            ))}
          </g>
          <rect x="-300" y="388" width="2520" height="300" fill="#1f5bb5" />
          <g className="am-deriva" style={{ '--dur': '5s' } as CSSProperties}>
            <path d={ondas(240, 6, 420)} fill="none" stroke="#fff" strokeWidth="4" opacity=".45" />
            <path d={ondas(320, 6, 460)} fill="none" stroke="#fff" strokeWidth="4" opacity=".3" />
          </g>
        </g>
      </g>
      {ventanas.map((x) => (
        <rect key={x} x={x} y="150" width="480" height="330" rx="70" fill="none" stroke="#cfdcef" strokeWidth="16" />
      ))}
      <rect y="540" width="1920" height="26" fill={NAVY} />
      <rect y="566" width="1920" height="8" fill={AMARILLO} />
      <rect y="574" width="1920" height="290" fill="#dfe8f5" />
      <rect y="860" width="1920" height="220" fill="#c3d3ea" />
    </svg>
  )
}

function Asiento({ cx }: { cx: number }) {
  // El cojín queda a y = 850 (a la altura de la cadera de la persona sentada)
  return (
    <svg className="am-abs" viewBox="0 0 260 330" style={{ left: cx - 130, top: 620, width: 260 }}>
      <rect x="30" y="0" width="200" height="250" rx="50" fill="#2f5fb3" />
      <rect x="60" y="16" width="140" height="48" rx="18" fill="#fff" opacity=".9" />
      <rect x="0" y="226" width="260" height="74" rx="28" fill="#3a6cc4" />
      <rect x="40" y="298" width="16" height="32" fill="#1d3f80" />
      <rect x="204" y="298" width="16" height="32" fill="#1d3f80" />
    </svg>
  )
}

const PERSONA_ASIENTO_W = 280
const sentadaEn = (cx: number): CSSProperties => {
  const s = PERSONA_ASIENTO_W / 300
  return { left: cx - 130 * s, top: 850 - 270 * s, width: PERSONA_ASIENTO_W }
}

/** 4b. A bordo, sentada, mientras le preparan el pedido. */
function VinetaAbordo() {
  return (
    <div className="am-capa">
      <SalonBarco />
      <Asiento cx={420} />
      <Asiento cx={960} />
      <Asiento cx={1500} />
      <Persona pose="asiento" style={sentadaEn(960)} />
      <motion.div
        className="am-tarjeta"
        style={{ left: 1110, top: 600 }}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9, duration: 0.5 }}
      >
        <CafeIcono size={40} />
        <div>
          <b>Pedido B-27</b>
          <span>
            En preparación<i className="am-puntos" />
          </span>
          <div className="am-progreso">
            <motion.i initial={{ scaleX: 0.1 }} animate={{ scaleX: 0.85 }} transition={{ delay: 1.2, duration: 3.4, ease: 'linear' }} />
          </div>
        </div>
      </motion.div>
    </div>
  )
}

/** 4c. Notificación «Tu pedido está listo». */
function VinetaAviso() {
  const tel = { x: 1110, y: 240, w: 300, h: 610 }
  return (
    <div className="am-capa">
      <SalonBarco />
      <Asiento cx={560} />
      <Persona pose="asiento" style={sentadaEn(560)} />
      <div className="am-capa am-velo" />
      <div className="am-abs" style={{ left: tel.x + tel.w / 2, top: tel.y + tel.h / 2 }}>
        {[0, 1].map((i) => (
          <motion.i
            key={i}
            className="am-onda-aviso"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1.5, opacity: [0, 0.5, 0] }}
            transition={{ delay: 0.9 + i * 0.5, duration: 1.4, ease: 'easeOut' }}
          />
        ))}
      </div>
      <motion.div
        className="am-capa"
        style={{ transformOrigin: `${tel.x + tel.w / 2}px ${tel.y + tel.h}px` }}
        animate={{ rotate: [0, 0, -2.5, 2.5, -2, 2, 0] }}
        transition={{ delay: 0.8, duration: 0.7, times: [0, 0.01, 0.2, 0.4, 0.6, 0.8, 1] }}
      >
        <Movil {...tel}>
          <div className="am-bloqueo">
            <BarraEstado hora="" claro />
            <div className="am-bloqueo-hora">08:14</div>
            <div className="am-bloqueo-fecha">A bordo del Bajamar Express</div>
            <motion.div
              className="am-noti"
              initial={{ opacity: 0, y: -90 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7, type: 'spring', stiffness: 260, damping: 22 }}
            >
              <i className="am-noti-ico">
                <svg viewBox="0 0 40 40" width="26" height="26">
                  <path d="M8 28 H32 M11 28 Q11 15 20 15 Q29 15 29 28 M20 15 V11 M10 10 l3 3 M30 10 l-3 3" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </i>
              <div>
                <small>FredOnBoard · ahora</small>
                <b>Tu pedido está listo</b>
                <span>Recógelo en la barra · B-27</span>
              </div>
            </motion.div>
          </div>
        </Movil>
      </motion.div>
    </div>
  )
}

/** 4d. En la barra: enseña el QR y se lleva el pedido. */
function VinetaRecoge() {
  return (
    <div className="am-capa">
      <svg className="am-capa" viewBox="0 0 1920 1080">
        <rect width="1920" height="1080" fill="#eef3fb" />
        <rect x="700" y="300" width="1100" height="16" rx="8" fill="#c9d7ec" />
        <rect x="700" y="420" width="1100" height="16" rx="8" fill="#c9d7ec" />
        {[760, 860, 1560, 1660].map((x, i) => (
          <rect key={x} x={x} y={i % 2 ? 240 : 250} width="50" height={i % 2 ? 60 : 50} rx="10" fill={i % 2 ? '#9db4dc' : '#f5e7c4'} />
        ))}
        <rect x="1010" y="130" width="500" height="96" rx="20" fill={NAVY} />
        <text x="1260" y="190" fontSize="34" fontWeight="700" fill="#fff" textAnchor="middle">
          Recogida <tspan fill={AMARILLO}>FredOnBoard</tspan>
        </text>
        <rect y="1000" width="1920" height="80" fill="#d5e0f0" />
      </svg>
      <Persona pose="barista" jersey="#ffffff" style={{ left: 1300 - 130 * 0.9, top: 740 - 270 * 0.9, width: 270 }} />
      {/* barra */}
      <svg className="am-capa" viewBox="0 0 1920 1080">
        <rect x="640" y="728" width="1280" height="24" rx="12" fill={AMARILLO} />
        <rect x="660" y="752" width="1260" height="330" fill={NAVY} />
      </svg>
      <motion.div
        className="am-abs am-bandeja"
        style={{ left: 1000, top: 652 }}
        initial={{ x: 0 }}
        animate={{ x: -250 }}
        transition={{ delay: 2.6, duration: 0.9, ease: [0.65, 0, 0.35, 1] }}
      >
        <CafeIcono size={52} />
        <BocadilloIcono size={84} />
      </motion.div>
      <Persona pose="barra" style={{ left: 380 - 130, top: 1000 - 440, width: 300 }} />
      <motion.div
        className="am-burbuja"
        style={{ left: 540, top: 250 }}
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.5, type: 'spring', stiffness: 260, damping: 20 }}
      >
        <Qr size={190} />
        <b>B-27</b>
        <motion.i
          className="am-burbuja-escaneo"
          initial={{ opacity: 0, scale: 1 }}
          animate={{ opacity: [0, 0.9, 0], scale: [1, 1.25, 1.35] }}
          transition={{ delay: 1.5, duration: 0.9 }}
        />
      </motion.div>
      <motion.div
        className="am-ok"
        style={{ left: 1420, top: 560 }}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.9, duration: 0.45 }}
      >
        ✓ B-27 entregado
      </motion.div>
    </div>
  )
}

/* ───────────────────────── Cierre ───────────────────────── */

function Cierre() {
  const entra = (delay: number) => ({
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { delay, duration: 0.7, ease: [0.22, 1, 0.36, 1] },
  })
  return (
    <div className="am-capa am-cierre">
      <svg className="am-capa" viewBox="0 0 1920 1080">
        <path d={`${ondas(480, 16, 900, 1920)} V1080 H0 Z`} fill={NAVY} />
        <path d={ondas(320, 8, 960, 1920)} fill="none" stroke="#2a5aa8" strokeWidth="5" />
        <path d={ondas(240, 8, 1030, 1920)} fill="none" stroke="#2a5aa8" strokeWidth="5" />
      </svg>
      <div className="am-cierre-contenido">
        <motion.div className="am-cierre-marca" {...entra(0.2)}>
          Fred<span>OnBoard</span>
        </motion.div>
        <motion.p className="am-cierre-claim" {...entra(0.7)}>
          Pide sin levantarte. <em>Recoge sin colas.</em>
        </motion.p>
        <motion.div className="am-cierre-logos" {...entra(1.2)}>
          <span className="am-logo-caja">
            <img src={logo('fred-olsen-express.png')} alt="Fred. Olsen Express" />
          </span>
          <img className="am-logo-tc" src={logo('talento-canario-blanco.png')} alt="Talento Canario" />
        </motion.div>
      </div>
    </div>
  )
}
