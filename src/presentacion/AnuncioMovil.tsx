// «Vídeo» animado de FredOnBoard para la presentación web (diapositiva 2), en pseudo-3D y con sonido.
//
// Guion: un móvil cae sobre una mesa vista en picado → un dedo hace scroll por el feed con
// inercia → frena en el anuncio de FredOnBoard (stories B7) → toque en «Pide ya» → la cámara
// atraviesa la pantalla → el móvil flota sobre el mar con el Bajamar Express en parallax y
// enseña los cuatro pasos → cierre con la marca.
//
// Todo cuelga de un único reloj `t` (segundos, MotionValue) y de la línea de tiempo ESCENAS.
// Los fotogramas clave están expresados como INI.<escena> + desfase, así que para ajustar
// una escena basta con tocar su duración en ESCENAS (y, si hace falta, sus desfases).
// Los efectos de sonido están en SONIDOS, junto a las escenas, con los mismos tiempos.
//
// Solo se animan `transform` y `opacity` (más `visibility` para apagar capas que no se ven).
// Lienzo interno fijo de 1920×1080 que se escala al contenedor (16:9).

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import {
  MotionConfig,
  motion,
  transform,
  cubicBezier,
  easeIn,
  easeInOut,
  easeOut,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type EasingFunction,
  type MotionValue,
} from 'framer-motion'
import { crearMotorSonido, leerSilencio, type Cue, type EstadoAudio, type SeccionMusica } from './sonido'
import './anuncio-movil.css'

/* ═════════════════════════ Línea de tiempo ═════════════════════════ */

const ESCENAS = [
  { id: 'entrada', dur: 4 }, //   0,0 –  4,0  el móvil cae sobre la mesa y se enciende
  { id: 'scroll', dur: 6.5 }, //   4,0 – 10,5  el dedo hace scroll con inercia por el feed
  { id: 'anuncio', dur: 5.5 }, // 10,5 – 16,0  frena en el anuncio; la cámara se acerca; stories
  { id: 'toque', dur: 3 }, //     16,0 – 19,0  toque en «Pide ya» y la cámara atraviesa la pantalla
  { id: 'pide', dur: 5 }, //      19,0 – 24,0  sale al mar: pedido confirmado y pagado
  { id: 'abordo', dur: 5 }, //    24,0 – 29,0  zarpa el barco: a bordo, sin levantarse
  { id: 'aviso', dur: 5 }, //     29,0 – 34,0  notificación «Tu pedido está listo» + vibración
  { id: 'recoge', dur: 5 }, //    34,0 – 39,0  QR escaneado: «✓ Entregado»
  { id: 'cierre', dur: 5.5 }, //  39,0 – 44,5  el móvil gira y se aleja; marca y claim
] as const

type EscenaId = (typeof ESCENAS)[number]['id']

const INI = {} as Record<EscenaId, number>
let acumulado = 0
for (const e of ESCENAS) {
  INI[e.id] = acumulado
  acumulado += e.dur
}
const TOTAL = acumulado // 44,5 s
/** Fotograma que se muestra cuando la diapositiva no está activa (vista del orador, miniaturas). */
const POSTER = INI.anuncio + 2.6

function indiceEscena(s: number) {
  let i = 0
  ESCENAS.forEach((e, k) => {
    if (s >= INI[e.id]) i = k
  })
  return i
}

const { entrada: E0, scroll: S0, anuncio: A0, toque: T0, pide: P0, abordo: B0, aviso: V0, recoge: R0, cierre: C0 } = INI

/* ═════════════════════════ Geometría ═════════════════════════ */

// Móvil (px del lienzo a escala 1)
const MW = 400
const MH = 820
const BISEL = 13
const GROSOR = 30
const CAPAS = 12 // láminas que forman el canto metálico en 3D
const SW = MW - BISEL * 2 // 374: ancho de la pantalla
const SH = MH - BISEL * 2 // 794

// Feed (coordenadas de pantalla)
const ESTADO_H = 44
const CAB_H = 52
const NAV_H = 64
const VISOR_TOP = ESTADO_H + CAB_H // 96
const HISTORIAS_H = 104
const POST_FIJO = 56 + 46 + 50 + 10 // cabecera + acciones + texto + hueco
const POSTS = [374, 300, 468, 374, 340, 468, 300, 374] // alto de la foto de cada post antes del anuncio
const AD_Y = HISTORIAS_H + POSTS.reduce((a, h) => a + h + POST_FIJO, 0) // y del anuncio dentro del feed
const AD_MARGEN = 8
const SCROLL_FIN = AD_Y - AD_MARGEN
const AD_CAB = 54
const AD_IMG = 480
const AD_PIE = 64
// Centro del botón «Pide ya» en coordenadas de pantalla (con el anuncio ya detenido)
const CTA = { x: SW - 14 - 64, y: VISOR_TOP + AD_MARGEN + AD_CAB + AD_IMG + AD_PIE / 2 }
// Yema del dedo en reposo (coordenadas de pantalla)
const YEMA = { x: 250, y: 560 }

const NAVY = '#0b3478'
const NAVY_OSC = '#071c45'
const AMARILLO = '#ffcc00'

const img = (n: string) => `campana/${n}.webp`
const logo = (n: string) => `logos/${n}`

const IMAGENES_FEED = [
  'B10-canarias-v1-1',
  'B6-carrusel-v1-2',
  'D-mupi-joven',
  'B10-canarias-v2-3',
  'B8-facebook-v1',
  'B6-carrusel-v2-5',
  'A3-mupi-v2',
  'B10-canarias-v1-4',
  'B9-linkedin-v1',
  'D-mupi-turista',
]
const STORIES = ['B7-story-v1-1', 'B7-story-v1-2', 'B7-story-v1-3']
const PRECARGA = [...IMAGENES_FEED.map(img), ...STORIES.map(img), logo('fred-olsen-express.png'), logo('talento-canario-blanco.png')]

/* ═════════════════════════ Utilidades de interpolación ═════════════════════════ */

type F = (v: number) => number
const lineal: EasingFunction = (v) => v
/** Inercia de scroll: sale con la velocidad del dedo y frena con suavidad. */
const inercia = cubicBezier(0.2, 0.5, 0.3, 1)
const frenada = cubicBezier(0.16, 0.55, 0.2, 1)
const salida = cubicBezier(0.7, 0, 0.2, 1)
const acelera = cubicBezier(0.6, 0, 0.95, 0.55)

/** Interpolador por tramos a partir de [t, valor] (los tiempos deben ir en orden). */
function tramos(pts: [number, number][], ease?: EasingFunction | EasingFunction[]): F {
  return transform(
    pts.map((p) => p[0]),
    pts.map((p) => p[1]),
    ease ? { ease } : undefined,
  )
}
/** 0 → 1 entre a y b. */
const rampa = (a: number, b: number, ease: EasingFunction = easeInOut): F => transform([a, b], [0, 1], { ease })
/** Entra en [a, a+fi] y sale en [b-fo, b]. */
const ventana = (a: number, b: number, fi = 0.4, fo = 0.4): F => {
  const i = rampa(a, a + fi)
  const o = rampa(b - fo, b)
  return (v) => i(v) * (1 - o(v))
}

/* ═════════════════════════ Coreografía de la mesa (escenas 1–4) ═════════════════════════ */

// Gestos de scroll: apoyar, arrastrar y soltar; el feed sigue con inercia.
const ARRASTRE = 0.14 // s con el dedo apoyado
const D_ARRASTRE = 0.035 // fracción del recorrido total que se mueve mientras arrastra
const GESTOS = [
  { p: S0 + 0.3, inercia: 1.43, d: 0.215 },
  { p: S0 + 2.15, inercia: 1.43, d: 0.235 },
  { p: S0 + 4.0, inercia: 1.43, d: 0.215 },
  { p: S0 + 6.05, inercia: 1.73, d: 0.195 }, // el último frena justo en el anuncio (≈ 11,92 s)
]
const fScroll: F = (() => {
  const pts: [number, number][] = [[0, 0]]
  const eases: EasingFunction[] = []
  let acc = 0
  GESTOS.forEach((g, i) => {
    pts.push([g.p, acc])
    eases.push(lineal)
    acc += D_ARRASTRE
    pts.push([g.p + ARRASTRE, acc])
    eases.push(lineal)
    acc += g.d
    pts.push([g.p + ARRASTRE + g.inercia, acc])
    eases.push(i === GESTOS.length - 1 ? frenada : inercia)
  })
  return tramos(pts, eases)
})()
const AD_LLEGA = GESTOS[3].p + ARRASTRE + GESTOS[3].inercia // 11,92 s

// Dedo: [t, x, y, altura sobre el cristal]; x/y relativos a YEMA, en px de pantalla.
const DEDO_KF: [number, number, number, number][] = (() => {
  const k: [number, number, number, number][] = [
    [0, 0, 760, 80],
    [E0 + 2.7, 0, 760, 80],
    [E0 + 3.5, 0, 0, 36],
  ]
  const arr = -D_ARRASTRE * SCROLL_FIN
  GESTOS.forEach((g, i) => {
    k.push([g.p - 0.12, 0, 0, 30], [g.p, 0, 0, 0], [g.p + ARRASTRE, 0, arr, 0], [g.p + 0.3, 0, arr - 46, 42])
    if (i < GESTOS.length - 1) k.push([g.p + 1.05, 0, 0, 36])
  })
  const dx = CTA.x - YEMA.x
  const dy = CTA.y - YEMA.y
  k.push(
    [A0 + 0.6, 0, 900, 90],
    [A0 + 4.5, dx, 900, 90],
    [T0 - 0.2, dx, dy, 30],
    [T0 + 0.18, dx, dy, 26],
    [T0 + 0.3, dx, dy, 0],
    [T0 + 0.42, dx, dy, 0],
    [T0 + 0.6, dx, dy + 10, 40],
    [T0 + 1.2, dx, 900, 90],
  )
  return k
})()
const fDedoX = tramos(DEDO_KF.map((k) => [k[0], k[1]]), easeInOut)
const fDedoY = tramos(
  DEDO_KF.map((k) => [k[0], k[2]]),
  DEDO_KF.slice(1).map((k, i) => (DEDO_KF[i][3] === 0 && k[3] === 0 ? lineal : easeInOut)),
)
const fDedoH = tramos(DEDO_KF.map((k) => [k[0], k[3]]), easeInOut)
const fDedoO: F = (v) => (v > E0 + 2.6 && v < A0 + 0.7) || (v > A0 + 4.4 && v < T0 + 1.25) ? 1 : 0

// Caída del móvil: y/z en px del mundo, giros en grados.
const fCaeY = tramos([[E0 + 0.15, -1350], [E0 + 1.3, 0]], easeIn)
const fCaeZ = tramos(
  [
    [E0 + 0.15, 650],
    [E0 + 1.3, 0],
    [E0 + 1.44, 16],
    [E0 + 1.6, 0],
    [E0 + 1.7, 4],
    [E0 + 1.8, 0],
  ],
  [easeIn, easeOut, easeIn, easeOut, easeIn],
)
const fCaeRX = tramos([[E0 + 0.15, 62], [E0 + 1.3, 0], [E0 + 1.44, 2.2], [E0 + 1.6, 0]], [easeOut, easeOut, easeIn])
const fCaeRY = tramos([[E0 + 0.15, -18], [E0 + 1.3, 0]], easeOut)
const fCaeRZ = tramos(
  [
    [E0 + 0.15, -40],
    [E0 + 1.3, -6],
    [E0 + 1.55, -8.4],
    [E0 + 1.8, -8],
    [T0 + 0.9, -8],
    [T0 + 2.3, 0],
  ],
  [easeOut, easeOut, easeInOut, lineal, easeInOut],
)

// Cámara sobre la mesa: inclinación (picado) y avance en Z (dolly).
const fCamRX = tramos([[0, 34], [A0 + 0.8, 34], [A0 + 2.6, 13], [T0 + 0.9, 13], [T0 + 2.3, 0]], [lineal, easeInOut, lineal, easeInOut])
const fCamZ = tramos(
  [
    [0, -40],
    [A0 + 0.8, 40],
    [A0 + 2.6, 330],
    [T0 + 0.9, 330], // quieta mientras se leen las stories
    [T0 + 2.55, 1330],
  ],
  [lineal, easeInOut, lineal, acelera],
)

const fPantallaOn = rampa(E0 + 1.95, E0 + 2.35)
const fCtaO = rampa(AD_LLEGA, AD_LLEGA + 0.1)
const fCtaS = tramos(
  [
    [AD_LLEGA, 0.6],
    [AD_LLEGA + 0.17, 1.08],
    [AD_LLEGA + 0.35, 1],
    [T0 + 0.28, 1],
    [T0 + 0.32, 0.9],
    [T0 + 0.5, 1],
  ],
  [easeOut, easeInOut, lineal, easeOut, easeOut],
)
const fStory2 = rampa(A0 + 3.3, A0 + 3.5)
const fStory3 = rampa(A0 + 4.7, A0 + 4.9)
const fBarra1 = rampa(AD_LLEGA, A0 + 3.3, lineal)
const fBarra2 = rampa(A0 + 3.3, A0 + 4.7, lineal)
const fBarra3 = rampa(A0 + 4.7, T0 + 1, lineal)
const fOndaS = tramos([[T0 + 0.3, 0.3], [T0 + 0.95, 2.6]], easeOut)
const fOndaO = tramos([[T0 + 0.28, 0], [T0 + 0.33, 0.85], [T0 + 0.95, 0]])
const fSplashS = tramos([[T0 + 0.45, 0.06], [T0 + 0.85, 1]], cubicBezier(0.2, 0.8, 0.2, 1))
const fSplashO = rampa(T0 + 0.45, T0 + 0.6)
const fLuzMesa = (v: number) => 1 - rampa(T0 + 0.9, T0 + 2)(v)
// Líneas de velocidad (desenfoque de movimiento simulado con capas que escalan y se funden)
const fVeloO = tramos([[T0 + 1.3, 0], [T0 + 2.1, 0.6], [T0 + 2.6, 0]])
const fVeloS = tramos([[T0 + 1.3, 0.6], [T0 + 2.6, 1.9]], easeIn)
// Cortinilla a pantalla completa con el «splash» de la app (une la mesa con el mar)
const fCortina = (reduce: boolean): F =>
  reduce ? ventana(T0 + 0.6, P0 + 0.5, 0.6, 0.5) : ventana(T0 + 2.15, P0 + 0.45, 0.35, 0.45)

/* ═════════════════════════ Coreografía del mar (escenas 5–9) ═════════════════════════ */

type PoseKF = { t: number; x: number; y: number; z: number; rx: number; ry: number; rz: number; sc: number }
const POSE_B: PoseKF[] = [
  { t: P0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sc: 5.6 }, // la pantalla llena el encuadre
  { t: P0 + 2.0, x: 400, y: 10, z: 0, rx: 7, ry: -22, rz: 2, sc: 0.86 },
  { t: P0 + 4.7, x: 410, y: 0, z: 0, rx: 4, ry: -15, rz: 1, sc: 0.86 },
  { t: B0 + 1.0, x: -400, y: 10, z: 0, rx: 8, ry: 20, rz: -3, sc: 0.86 },
  { t: B0 + 4.7, x: -390, y: 0, z: 0, rx: 5, ry: 14, rz: -2, sc: 0.86 },
  { t: V0 + 1.0, x: 400, y: 10, z: 0, rx: 5, ry: -14, rz: 1.5, sc: 0.86 },
  { t: V0 + 4.7, x: 410, y: 0, z: 0, rx: 3, ry: -8, rz: 0.5, sc: 0.86 },
  { t: R0 + 1.0, x: -380, y: 10, z: 0, rx: 4, ry: 14, rz: -1, sc: 0.86 },
  { t: R0 + 4.9, x: -370, y: 0, z: 0, rx: 1, ry: 6, rz: 0, sc: 0.86 },
  { t: C0 + 1.5, x: 0, y: -140, z: -2600, rx: 18, ry: 366, rz: -6, sc: 0.86 }, // gira y se aleja
]
const EASES_B: EasingFunction[] = [salida, lineal, easeInOut, lineal, easeInOut, lineal, easeInOut, lineal, cubicBezier(0.5, 0, 0.7, 0.4)]
const poseB = (k: keyof Omit<PoseKF, 't'>) =>
  tramos(
    POSE_B.map((p) => [p.t, p[k]]),
    EASES_B,
  )
const fBX = poseB('x')
const fBY = poseB('y')
const fBZ = poseB('z')
const fBRX = poseB('rx')
const fBRY = poseB('ry')
const fBRZ = poseB('rz')
const fBSC = poseB('sc')
const fFlota = rampa(P0 + 1.6, P0 + 2.6)
const fBalanceo = ventana(B0 + 0.4, V0 + 0.4, 1, 0.8)
const ZARPA = B0 + 0.4
const VIBRA: [number, number][] = [
  [V0 + 1.25, V0 + 1.75],
  [V0 + 2.0, V0 + 2.5],
]
const fVibra = (v: number) => (VIBRA.some(([a, b]) => v >= a && v < b) ? 1 : 0)
const fMovilBO = (v: number) => 1 - rampa(C0 + 1.0, C0 + 1.6)(v)

/** Desplazamiento acumulado del mar: deriva lenta y, al zarpar, avance rápido (rampa lineal de velocidad). */
function desplazamientoMar(v: number) {
  const v0 = 18
  const v1 = 120
  const R = 2.5
  const x = v - ZARPA
  const extra = x <= 0 ? 0 : x < R ? ((v1 - v0) * x * x) / (2 * R) : (v1 - v0) * (x - R / 2)
  return v0 * v + extra
}
const mod = (a: number, m: number) => ((a % m) + m) % m

// Pantallas del móvil flotante (fundidos encadenados)
const PANT = {
  splash: [P0 - 1, P0 + 0.9],
  pedido: [P0 + 0.7, B0 + 0.4],
  viaje: [B0 + 0.3, V0 + 0.4],
  bloqueo: [V0 + 0.3, R0 + 0.4],
  qr: [R0 + 0.3, TOTAL + 1],
} as const

const PAGO = P0 + 3.0 // «✓ Pagado» + chime
const NOTI = V0 + 1.2 // cae la notificación
const ESCANEO = R0 + 1.6 // empieza el barrido del QR
const ENTREGADO = R0 + 2.45 // beep + «✓ Entregado»

const fNotiY = tramos(
  [
    [NOTI, -270],
    [NOTI + 0.24, 10],
    [NOTI + 0.36, -4],
    [NOTI + 0.48, 0],
  ],
  [easeIn, easeOut, easeInOut],
)
const fNotiO = rampa(NOTI, NOTI + 0.08)
const fBarrido = rampa(ESCANEO, ENTREGADO - 0.1, easeInOut)
const fBarridoO = ventana(ESCANEO, ENTREGADO - 0.05, 0.12, 0.15)
const fEntregadoS = tramos([[ENTREGADO, 0.6], [ENTREGADO + 0.2, 1.06], [ENTREGADO + 0.38, 1]], [easeOut, easeInOut])
const fEntregadoO = rampa(ENTREGADO, ENTREGADO + 0.12)

const ROTULOS = [
  { a: P0 + 1.6, b: P0 + 4.9, lado: 'izq', titulo: 'Pide antes de embarcar', sub: 'Café y bocadillo, pagados desde el móvil' },
  { a: B0 + 1.0, b: B0 + 4.9, lado: 'der', titulo: 'A bordo, sin levantarte', sub: 'Sigue en tu asiento mientras lo preparan' },
  { a: V0 + 0.9, b: V0 + 4.9, lado: 'izq', titulo: 'Te avisa cuando está listo', sub: 'Una notificación y a la barra' },
  { a: R0 + 0.9, b: R0 + 4.8, lado: 'der', titulo: 'Recoge sin colas', sub: 'Enseñas el QR y te lo llevas' },
] as const

/* ═════════════════════════ Sonido: efectos sincronizados ═════════════════════════ */

/** Tics de scroll generados a partir de la propia curva de scroll: uno cada 150 px recorridos. */
function ticsDeScroll(): Cue[] {
  const out: Cue[] = []
  const paso = 1 / 240
  let prev = Math.floor((fScroll(S0) * SCROLL_FIN) / 150)
  for (let v = S0; v <= AD_LLEGA + 0.05; v += paso) {
    const px = fScroll(v) * SCROLL_FIN
    const c = Math.floor(px / 150)
    if (c !== prev) {
      const vel = (px - fScroll(v - 0.02) * SCROLL_FIN) / 0.02
      out.push({ t: +v.toFixed(3), efecto: 'tick', vol: Math.min(0.85, Math.max(0.2, vel / 1600)) })
      prev = c
    }
  }
  return out
}

const SONIDOS: Cue[] = [
  { t: E0 + 0.15, efecto: 'whoosh', dur: 1.15 }, // el móvil cae en escena
  { t: E0 + 1.3, efecto: 'aterriza' }, // se posa en la mesa
  ...ticsDeScroll(), // 4,3 – 11,9 s
  { t: AD_LLEGA + 0.02, efecto: 'pop' }, // aparece el anuncio / botón «Pide ya»
  { t: T0 + 0.3, efecto: 'click' }, // toque en «Pide ya»
  { t: T0 + 0.9, efecto: 'swoosh', dur: 1.65 }, // la cámara atraviesa la pantalla
  { t: PAGO - 0.25, efecto: 'click', vol: 0.45 }, // pulsa «Pagar»
  { t: PAGO, efecto: 'chime' }, // pago confirmado
  { t: ZARPA, efecto: 'bocina', dur: 1.1 }, // el barco zarpa
  { t: NOTI, efecto: 'notificacion' }, // «Tu pedido está listo»
  { t: VIBRA[0][0], efecto: 'vibracion', dur: VIBRA[0][1] - VIBRA[0][0] },
  { t: VIBRA[1][0], efecto: 'vibracion', dur: VIBRA[1][1] - VIBRA[1][0] },
  { t: ENTREGADO, efecto: 'beep' }, // lector de QR
  { t: C0 + 1.35, efecto: 'acorde' }, // entra el logotipo
]

/** Lecho musical (100 BPM: pulso de 0,6 s, compás de 2,4 s; los cortes caen en compás). */
function musica(s: number): SeccionMusica {
  const vol = Math.min(1, s / 2.5) * (1 - rampa(C0 - 0.2, C0 + 1.3, lineal)(s))
  const ritmo = (s >= 4.8 && s < 16.8) || (s >= 19.2 && s < 38.4)
  const arpegio = (s >= 9.6 && s < 16.8) || (s >= 19.2 && s < 38.4)
  const brillo = s < 4.8 ? 0.2 : s < 16.8 ? 0.45 : s < 19.2 ? 0.95 : s < 38.4 ? 0.6 : 0.35
  return { vol, ritmo, arpegio, brillo }
}

const GUION_SONIDO = { cues: SONIDOS, olas: [[P0 + 0.2, C0 + 0.4]] as [number, number][], musica, fin: C0 + 1.8 }

/* ═════════════════════════ Contextos ═════════════════════════ */

const Reloj = createContext<MotionValue<number>>(null as unknown as MotionValue<number>)
const Reducido = createContext(false)
/** MotionValue derivado del reloj. */
function useT<T>(fn: (v: number) => T): MotionValue<T> {
  return useTransform(useContext(Reloj), fn)
}

/* ═════════════════════════ Componente principal ═════════════════════════ */

export default function AnuncioMovil({ activo }: { activo: boolean }) {
  const reduce = useReducedMotion() ?? false
  const raiz = useRef<HTMLElement>(null)
  const [k, setK] = useState(0)
  const t = useMotionValue(activo ? 0 : POSTER)
  const [escena, setEscena] = useState(() => indiceEscena(activo ? 0 : POSTER))
  const [ciclo, setCiclo] = useState(0)
  const [silencio, setSilencio] = useState(leerSilencio)
  const [audio, setAudio] = useState<EstadoAudio>('activo')
  const motor = useMemo(() => crearMotorSonido(GUION_SONIDO), [])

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

  // Precarga de imágenes para que nada aparezca a medio decodificar
  useEffect(() => {
    PRECARGA.forEach((src) => {
      const i = new Image()
      i.decoding = 'async'
      i.src = src
    })
  }, [])

  useEffect(() => motor.alCambiarEstado(setAudio), [motor])

  // Reloj + sonido: arranca desde 0 al activarse (o al repetir); se para al desactivarse
  useEffect(() => {
    if (!activo) {
      t.set(POSTER)
      setEscena(indiceEscena(POSTER))
      return
    }
    t.set(0)
    setEscena(0)
    let vivo = true
    motor.iniciar().then((e) => vivo && setAudio(e))
    let raf = 0
    const t0 = performance.now()
    const tick = (ahora: number) => {
      const s = Math.min((ahora - t0) / 1000, TOTAL)
      t.set(s)
      motor.actualizar(s)
      const i = indiceEscena(s)
      setEscena((prev) => (prev === i ? prev : i))
      if (s < TOTAL) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      vivo = false
      cancelAnimationFrame(raf)
      motor.detener()
    }
  }, [activo, ciclo, t, motor])

  // Silencio: botón y tecla M (solo mientras la diapositiva está activa)
  useEffect(() => {
    motor.silenciar(silencio)
  }, [silencio, motor])
  useEffect(() => {
    if (!activo) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'm') return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) setSilencio((v) => !v)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [activo])

  const enMesa = escena <= 3 // entrada, scroll, anuncio, toque
  const enMar = escena >= 2 // se monta oculto desde «anuncio» para que esté listo al cruzar

  const cortar = {
    onPointerDown: (e: { stopPropagation(): void }) => e.stopPropagation(),
    onMouseDown: (e: { stopPropagation(): void }) => e.stopPropagation(),
    onKeyDown: (e: { stopPropagation(): void }) => e.stopPropagation(),
  }

  return (
    <MotionConfig reducedMotion="user">
      <Reloj.Provider value={t}>
        <Reducido.Provider value={reduce}>
          <section ref={raiz} className="am-raiz" aria-label="Anuncio animado de FredOnBoard">
            <p className="am-sr">
              Un móvil cae sobre una mesa y alguien hace scroll hasta un anuncio de FredOnBoard. Toca «Pide ya»: pide
              café y bocadillo antes de embarcar en el Bajamar Express, viaja sentado sin levantarse, el móvil le avisa
              cuando está listo y lo recoge en la barra enseñando un QR, sin colas. Pide sin levantarte. Recoge sin
              colas.
            </p>
            <div
              className="am-escenario"
              aria-hidden="true"
              style={{ transform: `translate(-50%, -50%) scale(${k})`, visibility: k ? 'visible' : 'hidden' }}
            >
              <div key={`${ciclo}-${activo ? 1 : 0}`} className="am-capa">
                {enMar && <Mar />}
                {enMesa && <Mesa />}
                <Cortinilla />
                {escena >= 7 && <Cierre />}
              </div>
            </div>

            <div className="am-controles">
              {activo && audio === 'bloqueado' && !silencio && (
                <button
                  type="button"
                  className="am-aviso-sonido"
                  onClick={(e) => {
                    e.stopPropagation()
                    motor.desbloquear().then(setAudio)
                  }}
                  {...cortar}
                >
                  🔇 Pulsa para activar el sonido
                </button>
              )}
              <button
                type="button"
                className="am-boton"
                aria-label={silencio ? 'Activar el sonido (M)' : 'Silenciar (M)'}
                aria-pressed={silencio}
                title={silencio ? 'Activar el sonido (M)' : 'Silenciar (M)'}
                onClick={(e) => {
                  e.stopPropagation()
                  setSilencio((v) => !v)
                  if (audio === 'bloqueado') motor.desbloquear().then(setAudio)
                }}
                {...cortar}
              >
                {silencio ? '🔇' : '🔊'}
              </button>
              <button
                type="button"
                className="am-boton"
                aria-label="Repetir animación"
                title="Repetir"
                onClick={(e) => {
                  e.stopPropagation()
                  setCiclo((c) => c + 1)
                }}
                {...cortar}
              >
                ⟲
              </button>
            </div>
          </section>
        </Reducido.Provider>
      </Reloj.Provider>
    </MotionConfig>
  )
}

/* ═════════════════════════ Móvil 3D ═════════════════════════ */

/**
 * Móvil con volumen: cara frontal (bisel, pantalla, isla, reflejo), trasera (módulo de cámaras)
 * y un canto metálico hecho con láminas apiladas en Z, con los botones laterales en las centrales.
 * `pose` es el transform completo; `reflejo` desplaza el brillo del cristal al girar.
 */
function Movil3D({
  pose,
  reflejo,
  cantos,
  children,
  encima,
}: {
  pose: MotionValue<string>
  reflejo: MotionValue<number>
  cantos?: MotionValue<'visible' | 'hidden'>
  children: ReactNode
  encima?: ReactNode
}) {
  const laminas = useMemo(
    () =>
      Array.from({ length: CAPAS }, (_, i) => {
        const u = i / (CAPAS - 1)
        const z = -GROSOR / 2 + u * GROSOR
        // el centro del canto es más claro (perfil redondeado que recoge la luz)
        const luz = 1 - Math.abs(u - 0.55) * 1.6
        const L = 30 + luz * 36
        const fondo = `linear-gradient(135deg, hsl(220 12% ${L + 10}%) 0%, hsl(222 16% ${L - 12}%) 28%, hsl(220 12% ${L + 16}%) 50%, hsl(222 18% ${L - 16}%) 74%, hsl(220 12% ${L + 6}%) 100%)`
        return { z, fondo, botones: i >= 3 && i <= CAPAS - 4 }
      }),
    [],
  )
  return (
    <motion.div className="m3-movil" style={{ transform: pose }}>
      <motion.div className="m3-cantos" style={{ visibility: cantos }}>
        {laminas.map(({ z, fondo, botones }, i) => (
          <i key={i} className="m3-canto" style={{ transform: `translateZ(${z}px)`, background: fondo }}>
            {botones && (
              <>
                <b className="m3-boton" style={{ left: -3, top: 168, height: 30 }} />
                <b className="m3-boton" style={{ left: -3, top: 230, height: 62 }} />
                <b className="m3-boton" style={{ left: -3, top: 306, height: 62 }} />
                <b className="m3-boton" style={{ right: -3, top: 262, height: 96 }} />
              </>
            )}
          </i>
        ))}
      </motion.div>
      <div className="m3-trasera" style={{ transform: `rotateY(180deg) translateZ(${GROSOR / 2 + 0.5}px)` }}>
        <div className="m3-camaras">
          <i />
          <i />
          <i />
          <s />
        </div>
        <span className="m3-trasera-logo">FredOnBoard</span>
      </div>
      <div className="m3-frontal" style={{ transform: `translateZ(${GROSOR / 2 + 0.5}px)` }}>
        <div className="m3-pantalla">{children}</div>
        <i className="m3-isla" />
        <div className="m3-cristal">
          <motion.i className="m3-reflejo" style={{ x: reflejo }} />
        </div>
      </div>
      {encima}
    </motion.div>
  )
}

/** Mano estilizada con el índice extendido; la yema está en (70, 6) del SVG. */
function Mano() {
  const uid = useId().replace(/:/g, '')
  const piel = `url(#${uid}p)`
  return (
    <svg className="m3-mano-svg" viewBox="0 0 250 760" width="250" height="760">
      <defs>
        <linearGradient id={`${uid}p`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#c98a68" />
          <stop offset=".35" stopColor="#efc2a2" />
          <stop offset=".6" stopColor="#e7b08f" />
          <stop offset="1" stopColor="#bf7f5e" />
        </linearGradient>
        <linearGradient id={`${uid}d`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#c58564" />
          <stop offset=".4" stopColor="#f3c9aa" />
          <stop offset=".7" stopColor="#e8b392" />
          <stop offset="1" stopColor="#c07f5f" />
        </linearGradient>
        <linearGradient id={`${uid}u`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff3ec" stopOpacity=".95" />
          <stop offset="1" stopColor="#f2cdbb" stopOpacity=".85" />
        </linearGradient>
        <linearGradient id={`${uid}s`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#7a3f26" stopOpacity="0" />
          <stop offset="1" stopColor="#7a3f26" stopOpacity=".35" />
        </linearGradient>
      </defs>
      <g stroke="rgba(120,60,36,.28)" strokeWidth="2">
        {/* dorso de la mano */}
        <path d="M18 430 C 18 340, 74 300, 140 300 C 204 300, 240 344, 240 430 L 250 760 L 6 760 Z" fill={piel} />
        {/* dedos recogidos */}
        <rect x="100" y="298" width="48" height="96" rx="24" fill={piel} />
        <rect x="142" y="310" width="46" height="90" rx="23" fill={piel} />
        <rect x="182" y="330" width="42" height="80" rx="21" fill={piel} />
        {/* pulgar */}
        <rect x="-4" y="330" width="58" height="190" rx="29" fill={piel} transform="rotate(-22 25 425)" />
        {/* índice */}
        <rect x="38" y="0" width="64" height="380" rx="32" fill={`url(#${uid}d)`} />
      </g>
      {/* uña y pliegues */}
      <rect x="49" y="9" width="42" height="58" rx="20" fill={`url(#${uid}u)`} />
      <path d="M56 16 Q70 11 84 16" stroke="#fff" strokeOpacity=".7" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M50 138 Q70 146 90 138 M52 150 Q70 156 88 150" stroke="rgba(130,70,45,.28)" strokeWidth="2" fill="none" />
      <path d="M48 252 Q70 262 92 252" stroke="rgba(130,70,45,.25)" strokeWidth="2" fill="none" />
      <rect x="0" y="560" width="250" height="200" fill={`url(#${uid}s)`} />
    </svg>
  )
}

/* ═════════════════════════ Escenas 1–4: la mesa ═════════════════════════ */

function Mesa() {
  const reduce = useContext(Reducido)
  const visible = useT((v) => (v < P0 - 0.45 ? 'visible' : 'hidden'))

  // Pose del móvil en el mundo
  const pose = useT((v) => {
    if (reduce) return `translate3d(0px, 0px, ${GROSOR / 2 + 1.5}px) rotateZ(-8deg)`
    return `translate3d(0px, ${fCaeY(v)}px, ${GROSOR / 2 + 1.5 + fCaeZ(v)}px) rotateX(${fCaeRX(v)}deg) rotateY(${fCaeRY(v)}deg) rotateZ(${fCaeRZ(v)}deg)`
  })
  const mundo = useT((v) =>
    reduce ? 'translateZ(0px) rotateX(34deg)' : `translateZ(${fCamZ(v)}px) rotateX(${fCamRX(v)}deg)`,
  )
  const reflejo = useT((v) => (reduce ? 0 : -(fCaeRZ(v) + 8) * 10 + (fCamRX(v) - 34) * 5 + fCaeRX(v) * 3))
  const cantos = useT((v) => (!reduce && fCamZ(v) > 900 ? 'hidden' : 'visible'))

  // Sombra proyectada: se aleja, crece y se aclara con la altura
  const sombra = useT((v) => {
    const z = reduce ? 0 : fCaeZ(v)
    const y = reduce ? 0 : fCaeY(v)
    const rz = reduce ? -8 : fCaeRZ(v)
    return `translate3d(${14 + z * 0.28}px, ${y + 22 + z * 0.4}px, 0.5px) rotateZ(${rz}deg) scale(${1 + z / 650})`
  })
  const sombraO = useT((v) => {
    const z = reduce ? 0 : fCaeZ(v)
    const y = reduce ? 0 : fCaeY(v)
    return y < -1000 ? 0 : 0.85 * (1 - Math.min(z / 800, 0.8))
  })
  const contacto = useT((v) => (reduce ? 0.9 : Math.max(0, 1 - fCaeZ(v) / 30) * (fCaeY(v) > -40 ? 0.9 : 0)))
  const contactoT = useT((v) => `translate3d(0px, ${reduce ? 0 : fCaeY(v)}px, 0.6px) rotateZ(${reduce ? -8 : fCaeRZ(v)}deg)`)

  // Dedo (en el espacio del móvil, por encima del cristal)
  const dedo = useT(
    (v) =>
      `translate3d(${fDedoX(v)}px, ${fDedoY(v)}px, ${GROSOR / 2 + 2 + fDedoH(v)}px)`,
  )
  const dedoO = useT((v) => (reduce ? 0 : fDedoO(v)))
  const luz = useT((v) => (reduce ? 1 : fLuzMesa(v)))
  const veloO = useT((v) => (reduce ? 0 : fVeloO(v)))
  const veloS = useT(fVeloS)
  const veloS2 = useT((v) => fVeloS(v) * 1.35)
  const intro = useT((v) => (reduce ? 1 - rampa(0, 0.6)(v) : 1 - rampa(0, 0.9)(v)))

  return (
    <motion.div className="am-capa m3-mesa" style={{ visibility: visible, zIndex: 2 }}>
      <div className="m3-camara">
        <motion.div className="m3-mundo" style={{ transform: mundo }}>
          <div className="m3-superficie" />
          <Billete />
          <Estuche />
          <motion.i className="m3-sombra" style={{ transform: sombra, opacity: sombraO }} />
          <motion.i className="m3-sombra-contacto" style={{ transform: contactoT, opacity: contacto }} />
          <div className="m3-ancla">
            <Movil3D
              pose={pose}
              reflejo={reflejo}
              cantos={cantos}
              encima={
                <motion.div
                  className="m3-mano"
                  style={{ left: BISEL + YEMA.x - 70, top: BISEL + YEMA.y - 6, transform: dedo, opacity: dedoO }}
                >
                  <Mano />
                </motion.div>
              }
            >
              <PantallaFeed />
            </Movil3D>
          </div>
        </motion.div>
      </div>

      {/* Luz de ventana y viñeteado (se apagan al entrar en la pantalla) */}
      <motion.div className="am-capa m3-luz-mesa" style={{ opacity: luz }} />
      <motion.div className="am-capa m3-velocidad" style={{ opacity: veloO }}>
        <motion.div className="am-capa" style={{ scale: veloS }}>
          <LineasVelocidad semilla={1} />
        </motion.div>
        <motion.div className="am-capa" style={{ scale: veloS2, opacity: 0.6 }}>
          <LineasVelocidad semilla={2} />
        </motion.div>
      </motion.div>
      <motion.div className="am-capa m3-negro" style={{ opacity: intro }} />
    </motion.div>
  )
}

function LineasVelocidad({ semilla }: { semilla: number }) {
  const lineas = useMemo(() => {
    let s = semilla * 9301 + 49297
    const r = () => {
      s = (s * 9301 + 49297) % 233280
      return s / 233280
    }
    return Array.from({ length: 56 }, (_, i) => {
      const a = (i / 56) * Math.PI * 2 + r() * 0.08
      const r0 = 380 + r() * 260
      const r1 = r0 + 260 + r() * 520
      return { a, r0, r1, w: 1.5 + r() * 3, o: 0.25 + r() * 0.5 }
    })
  }, [semilla])
  return (
    <svg className="am-capa" viewBox="0 0 1920 1080">
      {lineas.map((l, i) => (
        <line
          key={i}
          x1={960 + Math.cos(l.a) * l.r0}
          y1={540 + Math.sin(l.a) * l.r0 * 0.75}
          x2={960 + Math.cos(l.a) * l.r1}
          y2={540 + Math.sin(l.a) * l.r1 * 0.75}
          stroke="#fff"
          strokeOpacity={l.o}
          strokeWidth={l.w}
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}

/** Billete de embarque sobre la mesa. */
function Billete() {
  return (
    <div className="m3-billete">
      <div className="m3-billete-cab">
        <b>Fred. Olsen Express</b>
        <span>Tarjeta de embarque</span>
      </div>
      <div className="m3-billete-ruta">
        <div>
          <small>Origen</small>
          <b>SCT</b>
          <span>Santa Cruz de Tenerife</span>
        </div>
        <i>⟶</i>
        <div>
          <small>Destino</small>
          <b>AGA</b>
          <span>Agaete</span>
        </div>
      </div>
      <div className="m3-billete-pie">
        <span>
          <small>Buque</small>Bajamar Express
        </span>
        <span>
          <small>Salida</small>08:00
        </span>
        <span>
          <small>Asiento</small>14C
        </span>
      </div>
    </div>
  )
}

/** Estuche de auriculares (atrezo). */
function Estuche() {
  return (
    <div className="m3-estuche">
      <i />
    </div>
  )
}

/* ───────── Contenido de la pantalla: feed social con el anuncio ───────── */

function PantallaFeed() {
  const reduce = useContext(Reducido)
  const on = useT((v) => (reduce ? 1 : fPantallaOn(v)))
  // Con movimiento reducido el salto del feed se disimula con un fundido
  const scrollY = useT((v) => -SCROLL_FIN * (reduce ? (v < A0 ? 0 : 1) : fScroll(v)))
  const feedO = useT((v) => (reduce ? 1 - ventana(A0 - 0.4, A0 + 0.3, 0.3, 0.3)(v) : 1))
  const splashS = useT((v) => (reduce ? 1 : fSplashS(v)))
  const splashO = useT((v) => (reduce ? rampa(T0 + 0.3, T0 + 0.6)(v) : fSplashO(v)))
  const sombraDedo = useT((v) => {
    const h = fDedoH(v)
    return `translate(${YEMA.x + fDedoX(v) + h * 0.45}px, ${YEMA.y + fDedoY(v) + 30 + h * 0.8}px) scale(${1 + h / 70})`
  })
  const sombraDedoO = useT((v) => (reduce ? 0 : fDedoO(v) * Math.max(0.05, 0.5 - fDedoH(v) / 160)))
  // Cuando el splash ya tapa la pantalla, el feed se apaga (no hay que rasterizarlo durante el dolly)
  const feedVis = useT((v) => (v > T0 + 0.9 ? 'hidden' : 'visible'))

  return (
    <motion.div className="m3-scr" style={{ opacity: on }}>
      <BarraEstado hora="07:12" />
      <div className="fd-cab">
        <b>Inicio</b>
        <span />
        <IconoCorazon />
        <IconoAvion />
      </div>
      <motion.div className="fd-visor" style={{ visibility: feedVis }}>
        <motion.div className="fd-feed" style={{ y: scrollY, opacity: feedO }}>
          <Historias />
          {POSTS.map((h, i) => (
            <Post key={i} alto={h} i={i} />
          ))}
          <AnuncioFeed />
          <Post alto={374} i={8} />
          <Post alto={300} i={9} />
        </motion.div>
      </motion.div>
      <div className="fd-nav">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} className={i === 0 ? 'on' : undefined} />
        ))}
      </div>
      <motion.i className="m3-sombra-dedo" style={{ transform: sombraDedo, opacity: sombraDedoO }} />
      <motion.div
        className="m3-splash"
        style={{ scale: splashS, opacity: splashO, transformOrigin: `${CTA.x}px ${CTA.y}px` }}
      >
        <Splash />
      </motion.div>
    </motion.div>
  )
}

function Splash() {
  return (
    <div className="m3-splash-in">
      <b>
        Fred<span>OnBoard</span>
      </b>
      <small>On Board Club · Bajamar Express</small>
    </div>
  )
}

function BarraEstado({ hora, claro = false }: { hora: string; claro?: boolean }) {
  return (
    <div className={`m3-estado${claro ? ' claro' : ''}`}>
      <span>{hora}</span>
      <span className="m3-estado-ico">
        <i />
        <i />
        <i />
        <i />
        <em />
      </span>
    </div>
  )
}

function IconoCorazon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" className="fd-ico">
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}
function IconoAvion() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" className="fd-ico">
      <path d="M21 3 3 10.5l7 2.5 2.5 7L21 3zM10 13l5-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

const AVATARES = [
  'linear-gradient(135deg,#9db4dc,#5d7fbf)',
  'linear-gradient(135deg,#f2c79b,#d88a5e)',
  'linear-gradient(135deg,#9fd1b8,#4f9b7d)',
  'linear-gradient(135deg,#c9b8ea,#8b74c4)',
  'linear-gradient(135deg,#f3dd8a,#d1a73a)',
]

function Historias() {
  return (
    <div className="fd-historias">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="fd-historia">
          <i>
            <img src={img(IMAGENES_FEED[(i * 3 + 1) % IMAGENES_FEED.length])} alt="" />
          </i>
          <b style={{ width: 34 + ((i * 13) % 20) }} />
        </div>
      ))}
    </div>
  )
}

function Post({ alto, i }: { alto: number; i: number }) {
  return (
    <div className="fd-post">
      <div className="fd-post-cab">
        <i style={{ background: AVATARES[i % AVATARES.length] }} />
        <span>
          <b style={{ width: 90 + ((i * 37) % 70) }} />
          <s style={{ width: 50 + ((i * 23) % 40) }} />
        </span>
        <em>···</em>
      </div>
      <div className="fd-post-img" style={{ height: alto }}>
        <img src={img(IMAGENES_FEED[i % IMAGENES_FEED.length])} alt="" />
      </div>
      <div className="fd-post-acc">
        <IconoCorazon />
        <svg viewBox="0 0 24 24" width="24" height="24" className="fd-ico">
          <path d="M4 12a8 8 0 1 1 3.5 6.6L4 20l1.3-3.4A8 8 0 0 1 4 12z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        <IconoAvion />
      </div>
      <div className="fd-post-txt">
        <b style={{ width: 70 }} />
        <s style={{ width: 230 + ((i * 29) % 90) }} />
        <s style={{ width: 140 + ((i * 41) % 80) }} />
      </div>
    </div>
  )
}

function AnuncioFeed() {
  const reduce = useContext(Reducido)
  const o2 = useT(fStory2)
  const o3 = useT(fStory3)
  const b1 = useT((v) => (reduce ? (v >= A0 ? 1 : 0) : fBarra1(v)))
  const b2 = useT(fBarra2)
  const b3 = useT(fBarra3)
  const ctaO = useT((v) => (reduce ? (v >= A0 ? 1 : 0) : fCtaO(v)))
  const ctaS = useT((v) => (reduce ? 1 : fCtaS(v)))
  const ondaS = useT(fOndaS)
  const ondaO = useT((v) => (reduce ? 0 : fOndaO(v)))

  return (
    <div className="fd-ad">
      <div className="fd-ad-cab" style={{ height: AD_CAB }}>
        <i>F</i>
        <span>
          <b>FredOnBoard</b>
          <small>Patrocinado</small>
        </span>
        <em>···</em>
      </div>
      <div className="fd-ad-img" style={{ height: AD_IMG }}>
        <img src={img(STORIES[0])} alt="" />
        <motion.img src={img(STORIES[1])} alt="" style={{ opacity: o2 }} />
        <motion.img src={img(STORIES[2])} alt="" style={{ opacity: o3 }} />
        <div className="fd-ad-barras">
          {[b1, b2, b3].map((b, i) => (
            <span key={i}>
              <motion.i style={{ scaleX: b }} />
            </span>
          ))}
        </div>
      </div>
      <div className="fd-ad-pie" style={{ height: AD_PIE }}>
        <span>
          <b>Pide desde tu asiento</b>
          <small>On Board Club · Bajamar Express</small>
        </span>
        <motion.span className="fd-ad-cta" style={{ scale: ctaS, opacity: ctaO }}>
          Pide ya
        </motion.span>
        <motion.i className="fd-onda" style={{ scale: ondaS, opacity: ondaO }} />
      </div>
    </div>
  )
}

/* ═════════════════════════ Cortinilla (splash a pantalla completa) ═════════════════════════ */

function Cortinilla() {
  const reduce = useContext(Reducido)
  const o = useT(fCortina(reduce))
  const vis = useT((v) => (fCortina(reduce)(v) > 0 ? 'visible' : 'hidden'))
  return (
    <motion.div className="am-capa m3-cortina" style={{ opacity: o, visibility: vis, zIndex: 3 }}>
      {/* Mismo splash que la pantalla del móvil, a la escala con la que arranca el plano del mar */}
      <div className="m3-cortina-pantalla" style={{ transform: `scale(${POSE_B[0].sc})` }}>
        <Splash />
      </div>
    </motion.div>
  )
}

/* ═════════════════════════ Escenas 5–8: el mar ═════════════════════════ */

function Mar() {
  const reduce = useContext(Reducido)
  const visible = useT((v) => (v >= (reduce ? T0 + 1.1 : P0 - 0.5) ? 'visible' : 'hidden'))
  const mar = (f: number, ancho = 1920) => (v: number) => (reduce ? 0 : -mod(desplazamientoMar(v) * f, ancho))
  const xMontes = useT((v) => (reduce ? 0 : -desplazamientoMar(v) * 0.06))
  const xLejos = useT(mar(0.3))
  const xMedio = useT(mar(0.75))
  const xCerca = useT(mar(1.6))
  const ferryX = useT((v) => (reduce ? 0 : rampa(ZARPA, C0 + 1, lineal)(v) * 90))
  const ferryY = useT((v) => (reduce ? 0 : Math.sin(v * 1.5) * 3))
  const ferryR = useT((v) => (reduce ? 0 : Math.sin(v * 1.1) * 0.6))
  const estela = useT((v) => (reduce ? 1 : 0.15 + 0.85 * rampa(ZARPA, ZARPA + 1.5)(v)))
  const estelaS = useT((v) => (reduce ? 1 : 0.4 + 0.6 * rampa(ZARPA, ZARPA + 2.5)(v)))
  const olasY = useT((v) => (reduce ? 0 : Math.sin(v * 0.9) * 6))
  const olasY2 = useT((v) => (reduce ? 0 : Math.sin(v * 0.9 + 1) * 10))

  return (
    <motion.div className="am-capa m3-mar" style={{ visibility: visible, zIndex: 1 }}>
      <Cielo />
      <motion.div className="m3-capa-ancha" style={{ x: xMontes }}>
        <Montes />
      </motion.div>
      <div className="am-capa m3-agua" />
      <Destellos />
      <motion.div className="m3-olas" style={{ x: xLejos, top: 600 }}>
        <Olas capa="lejos" />
      </motion.div>
      <motion.div className="m3-ferry" style={{ x: ferryX, y: ferryY, rotate: ferryR }}>
        <motion.div className="m3-estela" style={{ opacity: estela, scaleX: estelaS }} />
        <Ferry />
      </motion.div>
      <motion.div className="m3-olas" style={{ x: xMedio, y: olasY, top: 690 }}>
        <Olas capa="medio" />
      </motion.div>

      <MovilFlotante />

      <motion.div className="m3-olas" style={{ x: xCerca, y: olasY2, top: 930 }}>
        <Olas capa="cerca" />
      </motion.div>
      <div className="am-capa m3-luz-mar" />
      {ROTULOS.map((r, i) => (
        <Rotulo key={i} n={i + 1} {...r} />
      ))}
    </motion.div>
  )
}

function MovilFlotante() {
  const reduce = useContext(Reducido)
  const pose = useT((v) => {
    if (reduce) return `translate3d(400px, 0px, 0px) scale(0.86)`
    const bal = fBalanceo(v)
    const flota = fFlota(v)
    const ph = v - ZARPA
    const vib = fVibra(v)
    const jit = vib ? Math.sin(v * 211) * Math.cos(v * 157) : 0
    const x = fBX(v) + jit * 7
    const y = fBY(v) + flota * Math.sin(v * 1.25) * 10
    const rx = fBRX(v) + flota * Math.sin(v * 0.9) * 1.5 + bal * Math.sin(ph * 1.9) * 2
    const ry = fBRY(v) + flota * Math.sin(v * 0.7 + 1) * 2
    const rz = fBRZ(v) + bal * Math.sin((ph * Math.PI * 2) / 3.4) * 3.6 + jit * 1.1
    return `translate3d(${x}px, ${y}px, ${fBZ(v)}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${fBSC(v)})`
  })
  const reflejo = useT((v) => (reduce ? 0 : -fBRY(v) * 7 - fBRZ(v) * 6))
  const cantos = useT((v) => (!reduce && fBSC(v) > 1.6 ? 'hidden' : 'visible'))
  const opacidad = useT((v) => (reduce ? 1 - rampa(C0, C0 + 0.8)(v) : fMovilBO(v)))
  // Sombra suave bajo el móvil (sobre el agua)
  const sombra = useT((v) => {
    const sc = reduce ? 0.86 : fBSC(v)
    const x = reduce ? 400 : fBX(v)
    return `translate(${x}px, ${(reduce ? 0 : fFlota(v) * Math.sin(v * 1.25) * 4) + 470 * sc}px) scale(${sc * (1 - (reduce ? 0 : fFlota(v)) * Math.sin(v * 1.25) * 0.06)})`
  })
  const sombraO = useT((v) => (reduce ? 0.5 : 0.55 * rampa(P0 + 1.2, P0 + 2.2)(v) * fMovilBO(v)))
  // Halo de aviso
  const haloS = useT((v) => 0.9 + 0.5 * rampa(NOTI, NOTI + 1.3, easeOut)(v))
  const haloO = useT((v) => (reduce ? 0 : tramos([[NOTI, 0], [NOTI + 0.15, 0.7], [NOTI + 1.3, 0]])(v)))

  return (
    <>
      <motion.i className="m3-sombra-mar" style={{ transform: sombra, opacity: sombraO }} />
      <motion.div className="am-capa m3-camara-mar" style={{ opacity: opacidad }}>
        <div className="m3-ancla">
          <Movil3D pose={pose} reflejo={reflejo} cantos={cantos}>
            <PantallasApp />
          </Movil3D>
        </div>
      </motion.div>
      <motion.i className="m3-halo" style={{ scale: haloS, opacity: haloO }} />
    </>
  )
}

/* ───────── Pantallas de la app en el móvil flotante ───────── */

/** Pantalla que entra y sale por fundido según PANT. */
function Pant({ rango, className, children }: { rango: readonly [number, number]; className?: string; children: ReactNode }) {
  const o = useT(ventana(rango[0], rango[1], 0.35, 0.35))
  const vis = useT((v) => (v > rango[0] - 0.05 && v < rango[1] + 0.05 ? 'visible' : 'hidden'))
  return (
    <motion.div className={`m3-scr ${className ?? ''}`} style={{ opacity: o, visibility: vis }}>
      {children}
    </motion.div>
  )
}

/** Elemento que aparece en `a` con un pequeño desplazamiento. */
function Ap({ a, dur = 0.45, dy = 14, className, style, children }: { a: number; dur?: number; dy?: number; className?: string; style?: CSSProperties; children: ReactNode }) {
  const reduce = useContext(Reducido)
  const f = useMemo(() => rampa(a, a + dur, easeOut), [a, dur])
  const opacity = useT(f)
  const y = useT((v) => (reduce ? 0 : (1 - f(v)) * dy))
  return (
    <motion.div className={className} style={{ ...style, opacity, y }}>
      {children}
    </motion.div>
  )
}

function PantallasApp() {
  return (
    <>
      <Pant rango={PANT.splash} className="m3-scr-splash">
        <Splash />
      </Pant>
      <Pant rango={PANT.pedido} className="ap">
        <PantallaPedido />
      </Pant>
      <Pant rango={PANT.viaje} className="ap">
        <PantallaViaje />
      </Pant>
      <Pant rango={PANT.bloqueo} className="ap-bloqueo">
        <PantallaBloqueo />
      </Pant>
      <Pant rango={PANT.qr} className="ap">
        <PantallaQr />
      </Pant>
    </>
  )
}

function CabApp({ sub }: { sub: string }) {
  return (
    <div className="ap-cab">
      <b>
        Fred<span>OnBoard</span>
      </b>
      <small>{sub}</small>
    </div>
  )
}

function PantallaPedido() {
  const reduce = useContext(Reducido)
  const pagarO = useT((v) => 1 - rampa(PAGO - 0.05, PAGO + 0.1)(v))
  const pagarS = useT((v) => (reduce ? 1 : tramos([[PAGO - 0.3, 1], [PAGO - 0.22, 0.94], [PAGO - 0.05, 1]])(v)))
  const pagadoO = useT(rampa(PAGO, PAGO + 0.12))
  const pagadoS = useT((v) => (reduce ? 1 : tramos([[PAGO, 0.6], [PAGO + 0.2, 1.08], [PAGO + 0.38, 1]], [easeOut, easeInOut])(v)))
  return (
    <>
      <BarraEstado hora="07:41" />
      <CabApp sub="Bajamar Express · Santa Cruz → Agaete · 08:00" />
      <div className="ap-tit">Tu pedido</div>
      <Ap a={P0 + 1.3} className="ap-item">
        <CafeIcono size={40} />
        <span>
          Café con leche canaria<small>Grande · leche entera</small>
        </span>
        <b>1,90 €</b>
      </Ap>
      <Ap a={P0 + 1.55} className="ap-item">
        <BocadilloIcono size={48} />
        <span>
          Bocadillo de jamón y queso<small>Pan de leña</small>
        </span>
        <b>4,50 €</b>
      </Ap>
      <Ap a={P0 + 1.9} className="ap-recogida">
        <span>Recogida en la barra</span>
        <b>08:15</b>
      </Ap>
      <Ap a={P0 + 2.2} className="ap-total">
        <span>Total</span>
        <b>6,40 €</b>
      </Ap>
      <div className="ap-pago">
        <motion.div className="ap-boton" style={{ opacity: pagarO, scale: pagarS }}>
          Pagar 6,40 €
        </motion.div>
        <motion.div className="ap-pagado" style={{ opacity: pagadoO, scale: pagadoS }}>
          <i>✓</i> Pagado
        </motion.div>
      </div>
      <Ap a={PAGO + 0.4} className="ap-codigo">
        Tu código <b>B-27</b>
      </Ap>
    </>
  )
}

function PantallaViaje() {
  const prog = useT((v) => 0.12 + 0.74 * rampa(B0 + 0.8, V0 - 0.1, lineal)(v))
  const barco = useT((v) => rampa(ZARPA, R0 + 2, lineal)(v) * 282)
  const ruta = useT((v) => rampa(ZARPA, R0 + 2, lineal)(v))
  return (
    <>
      <BarraEstado hora="08:06" />
      <CabApp sub="Pedido B-27" />
      <div className="ap-estado">
        <CafeIcono size={58} />
        <div>
          <b>En preparación</b>
          <span>Sigue en tu asiento: te avisamos</span>
        </div>
      </div>
      <div className="ap-progreso">
        <motion.i style={{ scaleX: prog }} />
      </div>
      <div className="ap-pasos">
        <span className="on">Pagado</span>
        <span className="on">Preparando</span>
        <span>Listo</span>
      </div>
      <div className="ap-ruta">
        <div className="ap-ruta-tit">Tu viaje</div>
        <div className="ap-ruta-linea">
          <motion.i className="ap-ruta-hecho" style={{ scaleX: ruta }} />
          <motion.span className="ap-ruta-barco" style={{ x: barco }} />
        </div>
        <div className="ap-ruta-pie">
          <span>
            <b>Santa Cruz</b>08:00
          </span>
          <span>
            <b>Agaete</b>09:20
          </span>
        </div>
      </div>
      <div className="ap-asiento">
        Asiento <b>14C</b> · Cubierta 2
      </div>
    </>
  )
}

function PantallaBloqueo() {
  const reduce = useContext(Reducido)
  const y = useT((v) => (reduce ? 0 : fNotiY(v)))
  const o = useT(fNotiO)
  return (
    <>
      <BarraEstado hora="" claro />
      <div className="ap-bl-fecha">miércoles, 3 de diciembre</div>
      <div className="ap-bl-hora">08:14</div>
      <motion.div className="ap-noti" style={{ y, opacity: o }}>
        <i className="ap-noti-ico">
          <svg viewBox="0 0 40 40" width="28" height="28">
            <path d="M8 28 H32 M11 28 Q11 15 20 15 Q29 15 29 28 M20 15 V11 M10 10 l3 3 M30 10 l-3 3" fill="none" stroke={AMARILLO} strokeWidth="3" strokeLinecap="round" />
          </svg>
        </i>
        <div>
          <small>
            FredOnBoard <em>ahora</em>
          </small>
          <b>Tu pedido está listo</b>
          <span>Recógelo en la barra · código B-27</span>
        </div>
      </motion.div>
      <div className="ap-bl-pie">
        <i />
        <i />
      </div>
    </>
  )
}

function PantallaQr() {
  const reduce = useContext(Reducido)
  const barrido = useT((v) => (reduce ? 0 : fBarrido(v) * 250))
  const barridoO = useT((v) => (reduce ? 0 : fBarridoO(v)))
  const okO = useT(fEntregadoO)
  const okS = useT((v) => (reduce ? 1 : fEntregadoS(v)))
  return (
    <>
      <BarraEstado hora="08:16" />
      <CabApp sub="Recogida en la barra" />
      <div className="ap-qr-tit">Enseña este código</div>
      <div className="ap-qr">
        <Qr size={236} />
        <motion.i className="ap-qr-barrido" style={{ y: barrido, opacity: barridoO }} />
      </div>
      <div className="ap-qr-cod">B-27</div>
      <div className="ap-qr-det">Café con leche · Bocadillo de jamón y queso</div>
      <motion.div className="ap-ok" style={{ opacity: okO, scale: okS }}>
        <i>✓</i>
        <b>Entregado</b>
        <span>¡Buen viaje!</span>
      </motion.div>
    </>
  )
}

function Rotulo({ n, a, b, lado: ladoGuion, titulo, sub }: { n: number; a: number; b: number; lado: 'izq' | 'der'; titulo: string; sub: string }) {
  const reduce = useContext(Reducido)
  // Con movimiento reducido el móvil no cambia de lado: los rótulos van siempre a la izquierda
  const lado = reduce ? 'izq' : ladoGuion
  const o = useT(ventana(a, b, 0.6, 0.45))
  const x = useT((v) => (reduce ? 0 : (1 - rampa(a, a + 0.8, easeOut)(v)) * (lado === 'izq' ? -40 : 40)))
  const y = useT((v) => (reduce ? 0 : rampa(b - 0.45, b)(v) * -16))
  const linea = useT((v) => rampa(a + 0.2, a + 0.9, easeOut)(v))
  return (
    <motion.div className={`m3-rotulo ${lado}`} style={{ opacity: o, x, y }}>
      <small>
        <motion.i style={{ scaleX: linea }} />0{n}
      </small>
      <h3>{titulo}</h3>
      <p>{sub}</p>
    </motion.div>
  )
}

/* ───────── Decorado del mar ───────── */

const HORIZONTE = 600

function Cielo() {
  const uid = useId().replace(/:/g, '')
  return (
    <svg className="am-capa" viewBox="0 0 1920 1080" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`${uid}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#071c45" />
          <stop offset=".22" stopColor="#0f3a80" />
          <stop offset=".42" stopColor="#3f78c0" />
          <stop offset=".52" stopColor="#9cc2ea" />
          <stop offset=".56" stopColor="#ffe6b3" />
        </linearGradient>
        <radialGradient id={`${uid}s`} cx="1470" cy={HORIZONTE - 18} r="520" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff6d8" stopOpacity=".95" />
          <stop offset=".12" stopColor="#ffe08a" stopOpacity=".55" />
          <stop offset=".45" stopColor="#ffcc00" stopOpacity=".12" />
          <stop offset="1" stopColor="#ffcc00" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}n`} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1920" height={HORIZONTE + 20} fill={`url(#${uid}c)`} />
      <rect width="1920" height={HORIZONTE + 20} fill={`url(#${uid}s)`} />
      <circle cx="1470" cy={HORIZONTE - 18} r="46" fill="#fff8e1" />
      {/* nubes altas, muy suaves */}
      {[
        [180, 230, 520, 16],
        [760, 170, 640, 12],
        [1240, 300, 560, 14],
        [420, 380, 700, 10],
        [1500, 420, 480, 9],
      ].map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx={h / 2} fill={`url(#${uid}n)`} />
      ))}
    </svg>
  )
}

function Montes() {
  const uid = useId().replace(/:/g, '')
  return (
    <svg width="2400" height="1080" viewBox="0 0 2400 1080">
      <defs>
        <linearGradient id={`${uid}t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5f7fb6" />
          <stop offset="1" stopColor="#a9c1e2" />
        </linearGradient>
        <linearGradient id={`${uid}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8eaad3" />
          <stop offset="1" stopColor="#c4d6ee" />
        </linearGradient>
      </defs>
      {/* Tenerife y el Teide (a la izquierda, de donde se sale) */}
      <path
        d={`M-40 ${HORIZONTE} L120 520 L300 468 L430 400 L500 352 L540 340 L585 350 L650 398 L780 452 L980 510 L1180 ${HORIZONTE} Z`}
        fill={`url(#${uid}t)`}
        opacity=".85"
      />
      <path d="M500 352 L540 340 L585 350 L566 368 L548 360 L528 372 Z" fill="#fff" opacity=".85" />
      {/* Gran Canaria a lo lejos (Agaete) */}
      <path
        d={`M1600 ${HORIZONTE} L1760 548 L1900 520 L2020 506 L2140 530 L2300 566 L2420 ${HORIZONTE} Z`}
        fill={`url(#${uid}g)`}
        opacity=".7"
      />
    </svg>
  )
}

function Destellos() {
  // Reflejo del sol en el agua (estático)
  const trazos = useMemo(() => {
    let s = 7
    const r = () => {
      s = (s * 16807) % 2147483647
      return s / 2147483647
    }
    return Array.from({ length: 70 }, () => {
      const y = HORIZONTE + 6 + Math.pow(r(), 1.6) * 330
      const d = (y - HORIZONTE) / 330
      const w = 10 + r() * 50 * (0.4 + d)
      const x = 1470 + (r() - 0.5) * (60 + d * 520)
      return { x, y, w, o: 0.25 + r() * 0.5 * (1 - d * 0.6) }
    })
  }, [])
  return (
    <svg className="am-capa" viewBox="0 0 1920 1080">
      {trazos.map((t, i) => (
        <rect key={i} x={t.x - t.w / 2} y={t.y} width={t.w} height={2.5} rx={1.25} fill="#fff1c0" opacity={t.o} />
      ))}
    </svg>
  )
}

/** Perfil de ola periódico (los periodos dividen 1920, así que la capa se repite sin costura). */
function perfil(y0: number, amps: [number, number, number][], ancho = 3840, paso = 16) {
  const pts: string[] = []
  for (let x = 0; x <= ancho; x += paso) {
    let y = y0
    for (const [a, n, fase] of amps) y += a * Math.sin(((x * n) / 1920) * Math.PI * 2 + fase)
    pts.push(`${x} ${y.toFixed(1)}`)
  }
  return pts
}

function Olas({ capa }: { capa: 'lejos' | 'medio' | 'cerca' }) {
  const uid = useId().replace(/:/g, '')
  const d = useMemo(() => {
    if (capa === 'lejos') {
      // Crestas finas en la franja del horizonte
      return Array.from({ length: 9 }, (_, i) => {
        const y = 12 + i * 10 + i * i * 0.6
        return { linea: `M${perfil(y, [[2 + i * 0.4, 6 + i, i], [1.2, 13, i * 2]]).join(' L')}`, o: 0.18 + i * 0.03, w: 1.5 + i * 0.25 }
      })
    }
    if (capa === 'medio') {
      return [
        { linea: `M${perfil(40, [[12, 4, 0], [6, 9, 1], [3, 17, 2]]).join(' L')}`, o: 0.35, w: 3 },
        { linea: `M${perfil(100, [[14, 5, 2], [7, 11, 0.5]]).join(' L')}`, o: 0.28, w: 3 },
        { linea: `M${perfil(160, [[16, 3, 1], [6, 8, 2.5]]).join(' L')}`, o: 0.22, w: 3 },
      ]
    }
    return [{ linea: `M${perfil(60, [[26, 3, 0], [12, 7, 1.2], [5, 15, 2]]).join(' L')}`, o: 0.5, w: 4 }]
  }, [capa])
  const relleno = useMemo(() => (capa === 'cerca' ? `M${perfil(60, [[26, 3, 0], [12, 7, 1.2], [5, 15, 2]]).join(' L')} L3840 300 L0 300 Z` : ''), [capa])
  return (
    <svg width="3840" height={capa === 'cerca' ? 300 : 240} className="m3-olas-svg">
      <defs>
        <linearGradient id={`${uid}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#123f8a" />
          <stop offset=".35" stopColor="#082456" />
          <stop offset="1" stopColor="#04112b" />
        </linearGradient>
      </defs>
      {relleno && <path d={relleno} fill={`url(#${uid}f)`} />}
      {d.map((l, i) => (
        <path key={i} d={l.linea} fill="none" stroke="#cfe2ff" strokeOpacity={l.o} strokeWidth={l.w} strokeLinecap="round" />
      ))}
    </svg>
  )
}

/** Bajamar Express (catamarán rápido) de perfil. */
function Ferry() {
  const uid = useId().replace(/:/g, '')
  return (
    <svg className="m3-ferry-svg" viewBox="0 0 600 170" width="460" height="130">
      <defs>
        <linearGradient id={`${uid}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d4deec" />
        </linearGradient>
        <linearGradient id={`${uid}v`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c5c9e" />
          <stop offset="1" stopColor="#0d2a5c" />
        </linearGradient>
        <linearGradient id={`${uid}r`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".6" stopColor="#fff" stopOpacity=".45" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* mástil y radar */}
      <path d="M330 8 V36 M318 18 H344" stroke="#9fb3d4" strokeWidth="3" />
      <path d="M330 4 H354 L349 10 L354 16 H330 Z" fill={AMARILLO} />
      {/* cubierta superior y puente */}
      <path d="M150 40 L420 40 Q446 40 470 66 L130 66 Z" fill={`url(#${uid}b)`} />
      <path d="M392 46 L428 46 Q444 48 456 62 L392 62 Z" fill={`url(#${uid}v)`} />
      {/* cubierta principal */}
      <path d="M40 66 L486 66 Q520 68 588 112 L28 112 Z" fill={`url(#${uid}b)`} />
      <path d="M70 78 L470 78 Q500 80 530 98 L70 98 Z" fill={`url(#${uid}v)`} />
      <path d="M70 78 L470 78 Q500 80 530 98 L70 98 Z" fill={`url(#${uid}r)`} opacity=".5" />
      {Array.from({ length: 13 }, (_, i) => (
        <path key={i} d={`M${96 + i * 30} 78 V98`} stroke="#ffffff" strokeOpacity=".5" strokeWidth="2" />
      ))}
      {/* casco */}
      <path d="M18 112 L594 112 L572 146 L44 146 Z" fill="#f4f7fc" />
      <path d="M22 118 L590 118 L586 124 L26 124 Z" fill={AMARILLO} />
      <path d="M28 126 L586 126 L572 146 L44 146 Z" fill={NAVY} />
      <text x="300" y="141" fontSize="13" fontWeight="800" fill="#fff" textAnchor="middle" letterSpacing="3">
        BAJAMAR EXPRESS
      </text>
      {/* hueco entre cascos del catamarán */}
      <path d="M150 146 H460 L452 154 H158 Z" fill="#05122c" opacity=".55" />
    </svg>
  )
}

/* ═════════════════════════ Cierre ═════════════════════════ */

function Cierre() {
  const reduce = useContext(Reducido)
  const fondo = useT(rampa(C0 + 0.3, C0 + 1.4))
  const marca = useT((v) => {
    if (reduce) return 'none'
    const u = rampa(C0 + 1.3, C0 + 2.6, cubicBezier(0.2, 0.7, 0.2, 1))(v)
    return `translateZ(${-500 * (1 - u)}px) rotateX(${38 * (1 - u)}deg) rotateY(${-20 * (1 - u)}deg)`
  })
  const marcaO = useT(rampa(C0 + 1.3, C0 + 1.9))
  const subrayado = useT(rampa(C0 + 2.0, C0 + 2.6, easeOut))
  return (
    <div className="am-capa m3-cierre" style={{ zIndex: 4 }}>
      <motion.div className="am-capa m3-cierre-fondo" style={{ opacity: fondo }} />
      <div className="m3-cierre-contenido">
        <div className="m3-cierre-3d">
          <motion.div className="m3-cierre-marca" style={{ transform: marca, opacity: marcaO }}>
            Fred<span>OnBoard</span>
            <motion.i style={{ scaleX: subrayado }} />
          </motion.div>
        </div>
        <Ap a={C0 + 2.1} dur={0.7} dy={24} className="m3-cierre-claim">
          Pide sin levantarte. <em>Recoge sin colas.</em>
        </Ap>
        <Ap a={C0 + 2.8} dur={0.7} dy={24} className="m3-cierre-logos">
          <span className="m3-logo-caja">
            <img src={logo('fred-olsen-express.png')} alt="Fred. Olsen Express" />
          </span>
          <img className="m3-logo-tc" src={logo('talento-canario-blanco.png')} alt="Talento Canario" />
        </Ap>
      </div>
    </div>
  )
}

/* ═════════════════════════ Iconos y QR ═════════════════════════ */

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
