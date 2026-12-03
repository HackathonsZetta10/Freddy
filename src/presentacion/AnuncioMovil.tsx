// «Vídeo» animado de FredOnBoard para la presentación web (diapositiva 2), en pseudo-3D y con sonido.
//
// Guion: rótulo de cine «Miércoles, 7:10 · La mañana antes de viajar» sobre la mesa en penumbra →
// un móvil cae sobre la mesa vista en picado → un punto de contacto hace scroll por el feed con
// inercia → frena en el anuncio de FredOnBoard (stories B7) → toque en «Pide ya» → la cámara
// atraviesa la pantalla → el móvil flota sobre el mar con el Bajamar Express en parallax (pide y
// zarpa) → la cámara entra en el barco: salón de butacas con el pedido «En preparación» → vuelta al
// mar con el aviso → la cafetería: pantalla de pedidos, QR, «✓ Entregado» y la bandeja → cierre.
//
// La barra espaciadora (o el botón ⏯) pausa y reanuda: se congelan el reloj y el AudioContext.
//
// Todo cuelga de un único reloj `t` (segundos, MotionValue) y de la línea de tiempo ESCENAS.
// Los fotogramas clave están expresados como INI.<escena> + desfase, así que para ajustar
// una escena basta con tocar su duración en ESCENAS (y, si hace falta, sus desfases).
// Los efectos de sonido están en SONIDOS, junto a las escenas, con los mismos tiempos.
//
// Solo se animan `transform` y `opacity` (más `visibility` para apagar capas que no se ven).
// Los interiores (salón y cafetería) son escenas CSS 3D: planos con `preserve-3d` y una cámara con
// `perspective`, igual que la mesa.
// Lienzo interno fijo de 1920×1080 que se escala al contenedor (16:9).
//
// Rendimiento y nitidez:
// · Regla de los zooms: ninguna capa termina con escala > 1. Lo que crece se pinta a su tamaño FINAL
//   (CSS `zoom` dentro de <CapaHD>) y se anima desde una escala pequeña hasta 1, así que letras y SVG
//   se rasterizan a resolución completa y solo se reducen. Las capas con `will-change` se pre-pintan
//   a escala 1 (con opacidad 0,001) antes de verse, para que Chrome fije ahí su resolución.
// · Los dos zooms grandes (la cámara que atraviesa la pantalla y el alejamiento en «pide») no escalan
//   la escena 3D: justo antes se sustituye por una réplica plana (2D) colocada exactamente donde
//   estaba (mesa debajo; cara del móvil con el splash, en la cortinilla), y solo se escalan esas capas.
// · Entrar en el barco (y en la cafetería) ya no es un zoom del mar: es un barrido lateral (paneo en
//   parallax de las capas ya compuestas) con fundido a blanco cálido (<Velo>), y el interior aparece
//   debajo del velo. Nada grande cambia de escala.
// · Pre-pintado: salón, cafetería y cierre se montan y PINTAN (opacidad 0,001, nunca `visibility:
//   hidden`) ~1,8 s antes de verse, escalonados para no coincidir; los interiores, además, con la
//   cámara en su pose final (la más cercana) para que se rastericen a su resolución máxima.
// · Sin `filter` en ninguna capa; `will-change` solo en lo que se anima con escala final ≤ 1.
// · El salón tiene ~17 planos 3D: las filas del fondo son un único SVG con la perspectiva ya calculada;
//   el mar de las ventanas es un degradado CSS que solo se desplaza con `transform`.
// · Modo ligero: si los 2 primeros segundos van a menos de ~40 fps, se apagan las capas más caras
//   (olas de primer plano, vapor, reflejos, destellos…) hasta el final.
// · Medidor: con `fps=1` en el hash (p. ej. `#/presentacion?d=2&fps=1`) se ven los fps en vivo y, al
//   terminar, la tabla de los segundos por debajo de 45 fps (y `console.table` con todo).

import {
  Fragment,
  createContext,
  useContext,
  useCallback,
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
import { crearMotorSonido, leerSilencio, type Cue, type EstadoAudio, type GuionSonido, type SeccionMusica } from './sonido'
import './anuncio-movil.css'

/* ═════════════════════════ Línea de tiempo ═════════════════════════ */

const ESCENAS = [
  { id: 'entrada', dur: 6 }, //   0,0 –  6,0  rótulo «Miércoles, 7:10» en penumbra; el móvil cae (2,15) y se enciende
  { id: 'scroll', dur: 6.5 }, //   6,0 – 12,5  el dedo hace scroll con inercia por el feed
  { id: 'anuncio', dur: 5.5 }, // 12,5 – 18,0  frena en el anuncio; la cámara se acerca; stories
  { id: 'toque', dur: 3 }, //     18,0 – 21,0  toque en «Pide ya» y la cámara atraviesa la pantalla (capa plana desde 19,6)
  { id: 'pide', dur: 4.5 }, //    21,0 – 25,5  sale al mar (capa plana hasta 22,2): pedido confirmado y pagado
  { id: 'abordo', dur: 9 }, //    25,5 – 34,5  zarpa el barco (mar) y entramos al salón de butacas (28,1)
  { id: 'aviso', dur: 4.5 }, //   34,5 – 39,0  vuelta al mar: «Tu pedido está listo» + vibración
  { id: 'recoge', dur: 6.5 }, //  39,0 – 45,5  la cafetería: B-27 en pantalla, QR, «✓ Entregado», bandeja
  { id: 'cierre', dur: 5.5 }, //  45,5 – 51,0  el móvil gira y se aleja; marca y claim
] as const

type EscenaId = (typeof ESCENAS)[number]['id']

const INI = {} as Record<EscenaId, number>
let acumulado = 0
for (const e of ESCENAS) {
  INI[e.id] = acumulado
  acumulado += e.dur
}
const TOTAL = acumulado // 51 s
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
/** El móvil empieza a caer (antes, el rótulo de apertura sobre la mesa en penumbra). */
const CAIDA = E0 + 2
/** Rótulo de apertura: aparece en 0,05–0,45 s y se funde antes de que el móvil se pose (3,3 s). */
const ROTULO_AP = { entra: 0.05, sale: 2.9 }
/** La escena 3D de la mesa se sustituye por su réplica plana (cámara ya sin inclinación). */
const PLANO_A = T0 + 1.6 // 19,6 s
/** Alejamiento en «pide»: hasta aquí manda la capa plana; desde aquí, el móvil 3D del mar. */
const CAMBIO_B = P0 + 1.2 // 22,2 s
/** La cámara entra en el barco: salón de butacas (dentro de «abordo», hasta el final de la escena). */
const SALON = B0 + 2.6 // 28,1 s
/** Cafetería: ocupa toda la escena «recoge» y sigue de fondo bajo el cierre. */
const BARRA = R0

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

// Réplicas planas de los zooms. Con la cámara sin inclinar y el móvil plano, cada capa de la escena
// es paralela a la pantalla y se ve igual que un plano 2D escalado `p / (p − z)` desde el centro.
const PERSP_MESA = 1600 // .m3-camara
const PERSP_MAR = 1800 // .m3-camara-mar
/** z de la cara frontal del móvil sobre la mesa: se apoya (GROSOR/2 + 1,5) y el frontal sale GROSOR/2 + 0,5. */
const Z_PANTALLA = GROSOR + 2
/** En el mar el frontal queda GROSOR/2 + 0,5 por delante del plano del móvil (scale() no escala z). */
const F_MAR = PERSP_MAR / (PERSP_MAR - (GROSOR / 2 + 0.5))
/** Escala del móvil con la que la capa plana cubre el lienzo (la misma con la que arranca «pide»). */
const SC_LLENO = 5.6
/** Avance final de la cámara de la mesa: la pantalla termina exactamente a SC_LLENO (con F_MAR). */
const Z_FIN = PERSP_MESA - Z_PANTALLA - PERSP_MESA / (SC_LLENO * F_MAR)
const escalaMesa = (z: number) => PERSP_MESA / (PERSP_MESA - z)

/** Resolución a la que se pinta la cara plana del móvil: la escala con la que termina el zoom (≈ 5,65). */
const Z_CARA = SC_LLENO * F_MAR
/**
 * Resolución de la réplica plana de la mesa. La mesa solo se ve hasta que la tapa la cortinilla
 * (escala ≈ 2,3); desde SAT_MESA su escala se satura con suavidad en Z_MESA, así nunca pasa de 1.
 */
const Z_MESA = 2.6
const SAT_MESA = 2.1
const escalaMesaPlano = (s: number) =>
  s <= SAT_MESA ? s : Z_MESA - (Z_MESA - SAT_MESA) * Math.exp(-(s - SAT_MESA) / (Z_MESA - SAT_MESA))
/**
 * Transform de una capa pintada a resolución `z` (ver <CapaHD>) que equivale a `translate(tx, ty)
 * scale(s)` desde el centro del lienzo sobre el contenido a escala 1. Su escala, s / z, nunca pasa de 1.
 */
const transformHD = (s: number, z: number, tx = 0, ty = 0) =>
  `translate(${960 * (1 - s) + tx}px, ${540 * (1 - s) + ty}px) scale(${s / z})`

const NAVY = '#0b3478'
const NAVY_OSC = '#071c45'
const AMARILLO = '#ffcc00'

const img = (n: string) => `campana/${n}.webp`
const logo = (n: string) => `logos/${n}`

const STORIES = ['B7-story-v1-1', 'B7-story-v1-2', 'B7-story-v1-3']
// Las stories primero: son lo que se ve más grande y lo único que puede retrasar el arranque.
// (Las publicaciones del feed ya no son imágenes: se dibujan en SVG, ver <IlustracionPost>.)
const PRECARGA = [...STORIES.map(img), logo('fred-olsen-express.png'), logo('talento-canario-blanco.png')]
/** Retraso máximo del arranque si las stories aún no han llegado por la red. */
const ESPERA_STORIES = 1500
/** Modo ligero: se mide la media de fotogramas en los primeros 2 s y, si baja de 40 fps, se activa. */
const MEDICION_MS = 2000
const FPS_MINIMO = 40

/* ═════════════════════════ Medidor de fotogramas (#…&fps=1) ═════════════════════════ */

/** Umbral de la tabla final del medidor. */
const FPS_TABLA = 45
type FilaFps = { segundo: number; escena: EscenaId; fps: number; peorMs: number }
/** Una vez visto `fps=1` en el hash se mantiene en la sesión (aunque la presentación reescriba el hash). */
let medidorFijado = false
function leerMedidor() {
  if (!medidorFijado && typeof window !== 'undefined' && /[?&#]fps=1(?:&|$)/.test(window.location.hash)) medidorFijado = true
  return medidorFijado
}
/**
 * Registro por segundo del vídeo: fotogramas, tiempo real y fotograma más lento. `pintar` recibe el
 * texto del contador en vivo cada ~250 ms (se escribe directamente en el DOM, sin renders de React).
 */
function crearRegistroFps(pintar: (texto: string) => void) {
  const n = Math.ceil(TOTAL)
  const fotos = new Array<number>(n).fill(0)
  const ms = new Array<number>(n).fill(0)
  const peor = new Array<number>(n).fill(0)
  let vf = 0
  let vms = 0
  return {
    fotograma(s: number, dt: number) {
      const i = Math.min(n - 1, Math.floor(s))
      fotos[i]++
      ms[i] += dt
      if (dt > peor[i]) peor[i] = dt
      vf++
      vms += dt
      if (vms >= 250) {
        pintar(`${Math.round((vf * 1000) / vms)} fps · t ${s.toFixed(1)} s`)
        vf = 0
        vms = 0
      }
    },
    filas(): FilaFps[] {
      const out: FilaFps[] = []
      for (let i = 0; i < n; i++) {
        if (!fotos[i] || ms[i] <= 0) continue
        out.push({
          segundo: i,
          escena: ESCENAS[indiceEscena(Math.min(i + 0.5, TOTAL))].id,
          fps: Math.round((fotos[i] * 10000) / ms[i]) / 10,
          peorMs: Math.round(peor[i] * 10) / 10,
        })
      }
      return out
    },
  }
}
function textoTablaFps(filas: FilaFps[]) {
  const lentas = filas.filter((f) => f.fps < FPS_TABLA)
  const cab = `Segundos por debajo de ${FPS_TABLA} fps (${lentas.length} de ${filas.length})`
  return [cab, 'segundo\tescena\tfps\tpeor fotograma (ms)', ...lentas.map((f) => `${f.segundo}\t${f.escena}\t${f.fps}\t${f.peorMs}`)].join('\n')
}
async function copiarTexto(texto: string) {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    // Respaldo para contextos sin permiso de portapapeles
    const ta = document.createElement('textarea')
    ta.value = texto
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}

/* ═════════════════════════ Carga de imágenes ═════════════════════════ */

const conReintento = (src: string) => `${src}${src.includes('?') ? '&' : '?'}r=1`
const cargas = new Map<string, Promise<void>>()
/**
 * Precarga una imagen (una sola vez por URL). Si falla, reintenta una vez con `?r=1`, la misma URL
 * que usará <ImgCampana> al reintentar, así que el reintento también queda en caché.
 * La promesa siempre se resuelve (cargue o no): solo sirve para saber cuándo dejar de esperar.
 */
function precargar(src: string): Promise<void> {
  let p = cargas.get(src)
  if (!p) {
    p = new Promise<void>((listo) => {
      const i = new Image()
      i.decoding = 'async'
      i.onload = () => listo()
      i.onerror = () => {
        const j = new Image()
        j.decoding = 'async'
        j.onload = j.onerror = () => listo()
        j.src = conReintento(src)
      }
      i.src = src
    })
    cargas.set(src, p)
  }
  return p
}
const esperar = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))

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
  { p: S0 + 6.05, inercia: 1.73, d: 0.195 }, // el último frena justo en el anuncio (≈ 13,92 s)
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
const AD_LLEGA = GESTOS[3].p + ARRASTRE + GESTOS[3].inercia // 13,92 s

// Dedo: [t, x, y, altura sobre el cristal]; x/y relativos a YEMA, en px de pantalla.
const DEDO_KF: [number, number, number, number][] = (() => {
  const k: [number, number, number, number][] = [
    [0, 0, 760, 80],
    [CAIDA + 2.7, 0, 760, 80],
    [CAIDA + 3.5, 0, 0, 36],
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
const fDedoO: F = (v) => (v > CAIDA + 2.6 && v < A0 + 0.7) || (v > A0 + 4.4 && v < T0 + 1.25) ? 1 : 0

// Apertura: penumbra sobre la mesa con el rótulo; se aclara mientras cae el móvil.
const fPenumbra = tramos([[0, 1], [0.7, 0.62], [CAIDA + 0.2, 0.62], [CAIDA + 1.1, 0]], [easeOut, lineal, easeInOut])
const fRotuloAp = ventana(ROTULO_AP.entra, ROTULO_AP.sale, 0.4, 0.6)

// Caída del móvil: y/z en px del mundo, giros en grados.
const fCaeY = tramos([[CAIDA + 0.15, -1350], [CAIDA + 1.3, 0]], easeIn)
const fCaeZ = tramos(
  [
    [CAIDA + 0.15, 650],
    [CAIDA + 1.3, 0],
    [CAIDA + 1.44, 16],
    [CAIDA + 1.6, 0],
    [CAIDA + 1.7, 4],
    [CAIDA + 1.8, 0],
  ],
  [easeIn, easeOut, easeIn, easeOut, easeIn],
)
const fCaeRX = tramos([[CAIDA + 0.15, 62], [CAIDA + 1.3, 0], [CAIDA + 1.44, 2.2], [CAIDA + 1.6, 0]], [easeOut, easeOut, easeIn])
const fCaeRY = tramos([[CAIDA + 0.15, -18], [CAIDA + 1.3, 0]], easeOut)
const fCaeRZ = tramos(
  [
    [CAIDA + 0.15, -40],
    [CAIDA + 1.3, -6],
    [CAIDA + 1.55, -8.4],
    [CAIDA + 1.8, -8],
    [T0 + 0.9, -8],
    [PLANO_A, 0], // recto antes de cambiar a la capa plana
  ],
  [easeOut, easeOut, easeInOut, lineal, easeInOut],
)

// Cámara sobre la mesa: inclinación (picado) y avance en Z (dolly).
const fCamRX = tramos([[0, 34], [A0 + 0.8, 34], [A0 + 2.6, 13], [T0 + 0.9, 13], [PLANO_A, 0]], [lineal, easeInOut, lineal, easeInOut])
const fCamZ = tramos(
  [
    [0, -40],
    [A0 + 0.8, 40],
    [A0 + 2.6, 330],
    [T0 + 0.9, 330], // quieta mientras se leen las stories
    [T0 + 2.55, Z_FIN], // desde PLANO_A lo recorre la réplica plana
  ],
  [lineal, easeInOut, lineal, acelera],
)

const fPantallaOn = rampa(CAIDA + 1.95, CAIDA + 2.35)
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
// Onda del toque: el aro está dibujado a su tamaño final (×2,6 en CSS) y crece de 0,3/2,6 hasta 1
const fOndaS = tramos([[T0 + 0.3, 0.3 / 2.6], [T0 + 0.95, 1]], easeOut)
const fOndaO = tramos([[T0 + 0.28, 0], [T0 + 0.33, 0.85], [T0 + 0.95, 0]])
const fSplashS = tramos([[T0 + 0.45, 0.06], [T0 + 0.85, 1]], cubicBezier(0.2, 0.8, 0.2, 1))
const fSplashO = rampa(T0 + 0.45, T0 + 0.6)
// La luz de ventana se apaga antes de PLANO_A: la cara plana (en la cortinilla) ya no la tiene encima
const fLuzMesa = (v: number) => 1 - rampa(T0 + 0.9, PLANO_A - 0.05)(v)
// Líneas de velocidad (desenfoque de movimiento simulado con capas que escalan y se funden).
// Se dibujan ya a su tamaño final (×VELO_FIN) y la capa crece de fVeloS/VELO_FIN hasta 1.
const fVeloO = tramos([[T0 + 1.3, 0], [T0 + 2.1, 0.6], [T0 + 2.6, 0]])
const VELO_FIN = 1.9
const fVeloS = tramos([[T0 + 1.3, 0.6], [T0 + 2.6, VELO_FIN]], easeIn)
/**
 * Pre-pintado de las réplicas planas (con opacidad 0,001 y a escala 1, su resolución final): la mesa
 * desde T0 − 0,2 y la cara del móvil desde T0 + 0,1 (escalonadas). Se ven desde PLANO_A (≥ 1,5 s después).
 */
const PRE_MESA: [number, number] = [T0 - 0.2, T0 + 0.05]
const PRE_CARA: [number, number] = [T0 + 0.1, T0 + 0.35]
// Cortinilla a pantalla completa con el «splash» de la app (une la mesa con el mar).
// Con movimiento: entra sobre el final del zoom y su fondo se funde al salir al mar, mientras la cara
// plana del móvil encoge hasta CAMBIO_B. Con movimiento reducido: solo un fundido de ida y vuelta.
const fCortinaReducida = ventana(T0 + 0.6, P0 + 0.5, 0.6, 0.5)
const CORTINA_A = T0 + 2.15
const fCortinaEntra = rampa(CORTINA_A, T0 + 2.5)
const fCortinaFondo = (v: number) => 1 - rampa(P0, P0 + 0.45)(v)

/* ═════════════════════════ Coreografía del mar (pide, zarpa y aviso) ═════════════════════════ */

type PoseKF = { t: number; x: number; y: number; z: number; rx: number; ry: number; rz: number; sc: number }
const POSE_B: PoseKF[] = [
  { t: P0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sc: SC_LLENO }, // la pantalla llena el encuadre
  { t: P0 + 2.0, x: 400, y: 10, z: 0, rx: 7, ry: -22, rz: 2, sc: 0.86 },
  { t: P0 + 4.2, x: 410, y: 0, z: 0, rx: 4, ry: -15, rz: 1, sc: 0.86 },
  { t: B0 + 1.0, x: -400, y: 10, z: 0, rx: 8, ry: 20, rz: -3, sc: 0.86 }, // zarpa
  { t: SALON + 0.2, x: -420, y: 0, z: 0, rx: 6, ry: 16, rz: -2, sc: 0.86 },
  { t: V0 - 0.6, x: 400, y: 10, z: 0, rx: 5, ry: -14, rz: 1.5, sc: 0.86 }, // cambia de lado, oculto tras el salón
  { t: V0 + 4.2, x: 410, y: 0, z: 0, rx: 3, ry: -8, rz: 0.5, sc: 0.86 },
  { t: R0 + 0.5, x: 405, y: -10, z: 0, rx: 3, ry: -8, rz: 0.5, sc: 0.86 },
]
const EASES_B: EasingFunction[] = [salida, lineal, easeInOut, lineal, easeInOut, lineal, lineal]
/**
 * Los giros no empiezan hasta CAMBIO_B: hasta entonces la pose es solo traslación y escala, idéntica a
 * la de la capa plana que la sustituye (así el relevo plano → 3D no se nota).
 */
const poseB = (k: keyof Omit<PoseKF, 't'>) => {
  const pts: [number, number][] = POSE_B.map((p) => [p.t, p[k]])
  if (k === 'rx' || k === 'ry' || k === 'rz') {
    pts.splice(1, 0, [CAMBIO_B, 0])
    return tramos(pts, [lineal, easeInOut, ...EASES_B.slice(1)])
  }
  return tramos(pts, EASES_B)
}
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
  [V0 + 1.05, V0 + 1.55],
  [V0 + 1.8, V0 + 2.3],
]
const fVibra = (v: number) => (VIBRA.some(([a, b]) => v >= a && v < b) ? 1 : 0)

/** Oleaje que comparten los interiores (balanceo y cabeceo): periodo de 4,2 s. */
const ola = (v: number, fase = 0) => Math.sin(((v - ZARPA) * Math.PI * 2) / 4.2 + fase)

// Transiciones mar → interior (en SALON y en BARRA): ya no hay zoom. La cámara «panea» hacia el
// ferry (las capas del mar, ya compuestas, se desplazan en parallax: solo `transform`) mientras un
// velo blanco cálido entra barriendo desde la derecha; con el velo opaco, el interior (pre-pintado)
// se enciende debajo y el velo sale barriendo hacia la izquierda.
const CORTES = [SALON, BARRA] as const
/** Velo: entra en [c − 0,55, c − 0,2], opaco hasta c, sale en [c, c + 0,45]. */
const fBlanco: F = (v) => {
  for (const c of CORTES) {
    if (v > c - 0.55 && v < c + 0.45) return rampa(c - 0.55, c - 0.2, easeIn)(v) * (1 - rampa(c, c + 0.45, easeOut)(v))
  }
  return 0
}
/** Barrido del velo: llega desde +BLANCO_X y se va hacia −BLANCO_X. */
const BLANCO_X = 300
const fBlancoX: F = (v) => {
  for (const c of CORTES) {
    if (v > c - 0.6 && v < c + 0.5) return v < c - 0.1 ? (1 - rampa(c - 0.55, c - 0.2, easeOut)(v)) * BLANCO_X : -rampa(c, c + 0.45, easeIn)(v) * BLANCO_X
  }
  return 0
}
/** Paneo del mar hacia el ferry (px que se desplaza la capa de referencia; vuelve a 0 ya oculto). */
const PANEO = 170
const fPaneo: F = (v) => {
  for (const c of CORTES) {
    if (v > c - 0.6 && v < c + 1) return rampa(c - 0.6, c - 0.15, easeIn)(v) * PANEO
  }
  return 0
}
/** Opacidad de los interiores: se encienden de golpe bajo el velo opaco. */
const fSalonO = (v: number) => rampa(SALON - 0.15, SALON - 0.1, lineal)(v) * (1 - rampa(V0 - 0.35, V0 + 0.25)(v))
const fBarraO = rampa(BARRA - 0.15, BARRA - 0.1, lineal)
/**
 * Pre-pintado de los interiores (y del cierre): montados y pintados con opacidad 0,001 desde PRE antes
 * de verse; durante el primer tramo (PRE_POSE), con la cámara en su pose final para rasterizar a la
 * resolución máxima. Escalonados: salón 26,3 s · mar de vuelta 33,0 s · cafetería 37,2 s · cierre 43,9 s.
 */
const PRE = 1.8
const PRE_POSE = 0.6
/** El mar solo se pinta cuando no lo tapa un interior opaco (vuelve 1,5 s antes de que se vaya el salón). */
const marVisible = (v: number, reduce: boolean) =>
  v >= (reduce ? T0 + 1.1 : P0 - 0.5) && !(v > SALON + 0.1 && v < V0 - 1.5) && v < BARRA + 0.1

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
// El splash sigue entero hasta CAMBIO_B (es lo que muestra la capa plana que el móvil 3D releva).
const PANT = {
  splash: [P0 - 1, CAMBIO_B + 0.35],
  pedido: [CAMBIO_B + 0.1, B0 + 0.4],
  viaje: [B0 + 0.3, V0 + 0.4],
  bloqueo: [V0 + 0.3, R0 + 1],
} as const

const PAGO = P0 + 2.8 // «✓ Pagado» + chime
const TARJETA = SALON + 1.1 // la tarjeta «En preparación» aparece sobre el pasajero
const NOTI = V0 + 1.0 // cae la notificación
const B27 = BARRA + 0.7 // «B-27» se enciende en la pantalla de pedidos listos
const VAPOR = BARRA + 0.3 // la máquina de café espuma la leche
const ESCANEO = BARRA + 2.4 // empieza el barrido del QR
const ENTREGADO = BARRA + 3.25 // beep + «✓ Entregado»
const BANDEJA = BARRA + 3.6 // la bandeja se desliza al frente (dura 1,1 s)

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

// `fijo`: rótulo de un interior, cuyo encuadre no depende del lado del móvil (se respeta con movimiento reducido)
const ROTULOS = [
  { a: P0 + 1.6, b: P0 + 4.4, lado: 'izq', fijo: false, titulo: 'Pide antes de embarcar', sub: 'Café y bocadillo, pagados desde el móvil' },
  { a: SALON + 0.8, b: V0 - 0.3, lado: 'der', fijo: true, titulo: 'A bordo, sin levantarte', sub: 'Sigue en tu asiento mientras lo preparan' },
  { a: V0 + 0.7, b: V0 + 4.4, lado: 'izq', fijo: false, titulo: 'Te avisa cuando está listo', sub: 'Una notificación y a la barra' },
  { a: R0 + 0.8, b: C0 - 0.1, lado: 'der', fijo: true, titulo: 'Recoge sin colas', sub: 'Enseñas el QR y te lo llevas' },
] as const

/* ═════════════════════════ Coreografía de la cafetería ═════════════════════════ */

// Móvil en primer plano con el QR, a la izquierda, girado hacia el lector de la barra.
const POSE_R: PoseKF[] = [
  { t: BARRA + 0.9, x: -470, y: 780, z: 0, rx: 20, ry: 30, rz: -7, sc: 0.6 },
  { t: BARRA + 2.0, x: -470, y: 40, z: 0, rx: 6, ry: 24, rz: -3, sc: 0.6 },
  { t: C0, x: -460, y: 30, z: 0, rx: 5, ry: 20, rz: -2, sc: 0.6 },
  { t: C0 + 1.5, x: 0, y: -140, z: -2600, rx: 18, ry: 380, rz: -6, sc: 0.6 }, // gira y se aleja
]
const EASES_R: EasingFunction[] = [salida, lineal, cubicBezier(0.5, 0, 0.7, 0.4)]
const poseR = (k: keyof Omit<PoseKF, 't'>) =>
  tramos(
    POSE_R.map((p) => [p.t, p[k]]),
    EASES_R,
  )
const fRX = poseR('x')
const fRY = poseR('y')
const fRZ = poseR('z')
const fRRX = poseR('rx')
const fRRY = poseR('ry')
const fRRZ = poseR('rz')
const fRSC = poseR('sc')
const fMovilRO = (v: number) => rampa(BARRA + 0.9, BARRA + 1.2)(v) * (1 - rampa(C0 + 1.0, C0 + 1.6)(v))
/** La bandeja avanza por la encimera (z del mundo de la cafetería). */
const BANDEJA_Z = [-300, -120] as const
const fBandejaZ = tramos([[BANDEJA, BANDEJA_Z[0]], [BANDEJA + 1.1, BANDEJA_Z[1]]], cubicBezier(0.3, 0, 0.15, 1))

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
  // 0 – 2,15 s: rótulo de apertura; solo suenan el lecho musical y el ambiente de habitación
  { t: CAIDA + 0.15, efecto: 'whoosh', dur: 1.15 }, // el móvil cae en escena
  { t: CAIDA + 1.3, efecto: 'aterriza' }, // se posa en la mesa
  ...ticsDeScroll(), // 6,3 – 13,9 s
  { t: AD_LLEGA + 0.02, efecto: 'pop' }, // aparece el anuncio / botón «Pide ya»
  { t: T0 + 0.3, efecto: 'click' }, // toque en «Pide ya»
  { t: T0 + 0.9, efecto: 'swoosh', dur: 1.65 }, // la cámara atraviesa la pantalla
  { t: PAGO - 0.25, efecto: 'click', vol: 0.45 }, // pulsa «Pagar»
  { t: PAGO, efecto: 'chime' }, // pago confirmado
  { t: ZARPA, efecto: 'bocina', dur: 1.1 }, // el barco zarpa
  { t: SALON - 0.62, efecto: 'whoosh', dur: 0.95, vol: 0.4 }, // barrido + velo: entramos en el barco
  { t: TARJETA, efecto: 'pop', vol: 0.45 }, // tarjeta «En preparación» sobre el pasajero
  { t: NOTI, efecto: 'notificacion' }, // «Tu pedido está listo»
  { t: VIBRA[0][0], efecto: 'vibracion', dur: VIBRA[0][1] - VIBRA[0][0] },
  { t: VIBRA[1][0], efecto: 'vibracion', dur: VIBRA[1][1] - VIBRA[1][0] },
  { t: BARRA - 0.62, efecto: 'whoosh', dur: 0.95, vol: 0.4 }, // barrido + velo: entramos en la cafetería
  { t: VAPOR, efecto: 'vapor', dur: 2.0 }, // la máquina de café espuma la leche
  { t: B27, efecto: 'pop', vol: 0.6 }, // «B-27» en la pantalla de pedidos listos
  { t: ENTREGADO, efecto: 'beep' }, // lector de QR
  { t: BANDEJA, efecto: 'bandeja', dur: 1.1 }, // la bandeja se desliza y la taza tintinea
  { t: C0 + 1.35, efecto: 'acorde' }, // entra el logotipo
]

/** Redondea al compás más cercano (2,4 s), para que los cortes de la música caigan en compás. */
const alCompas = (s: number) => Math.round(s / 2.4) * 2.4
/** Entra el ritmo (con el primer gesto de scroll): 7,2 s. */
const RITMO_INI = alCompas(S0 + 0.8)
/** Entra el arpegio: 12,0 s. */
const ARPEGIO_INI = alCompas(S0 + 5.6)
/** Corte de ritmo mientras la cámara atraviesa la pantalla: 19,2 s. */
const CORTE = alCompas(T0 + 0.8)
/** Vuelve el ritmo, ya en el mar: 21,6 s. */
const VUELTA = alCompas(P0 + 0.2)
const fFinMusica = rampa(C0 - 0.2, C0 + 1.3, lineal)
/** Apertura más suave (solo pad) hasta que el móvil cae. */
const fVolApertura = (s: number) => 0.7 + 0.3 * rampa(CAIDA, CAIDA + 1.2, lineal)(s)

/** Lecho musical (100 BPM: pulso de 0,6 s, compás de 2,4 s; los cortes caen en compás). */
function musica(s: number): SeccionMusica {
  const vol = Math.min(1, s / 2.5) * fVolApertura(s) * (1 - fFinMusica(s))
  const fin = alCompas(C0) // 45,6
  // En el salón el ritmo calla: queda el pad, el arpegio y el ambiente de cabina
  const salon = s >= alCompas(SALON) && s < alCompas(V0 - 1)
  const ritmo = (s >= RITMO_INI && s < CORTE) || (s >= VUELTA && s < fin && !salon)
  const arpegio = (s >= ARPEGIO_INI && s < CORTE) || (s >= VUELTA && s < fin)
  const brillo = s < RITMO_INI ? 0.2 : s < CORTE ? 0.45 : s < VUELTA ? 0.95 : salon ? 0.4 : s < fin ? 0.6 : 0.35
  return { vol, ritmo, arpegio, brillo }
}

const GUION_SONIDO: GuionSonido = {
  cues: SONIDOS,
  ambientes: {
    // la habitación (apertura y mesa), hasta que la cámara entra en la pantalla
    habitacion: [[0, PLANO_A]],
    // fuera: olas abiertas mientras el móvil flota sobre el mar
    olas: [
      [P0 + 0.2, SALON - 0.3],
      [V0 - 0.3, BARRA - 0.3],
    ],
    // dentro del salón: las olas llegan apagadas a través del casco
    casco: [[SALON - 0.5, V0 - 0.1]],
    // murmullo de cabina y motores en el salón y en la cafetería
    cabina: [
      [SALON - 0.5, V0 - 0.1],
      [BARRA - 0.5, C0 + 0.8],
    ],
  },
  musica,
  fin: C0 + 1.8,
}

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
  // Pausa: `pausado` es lo que pidió el usuario (indicador y botón); `congelado` es lo que lee el
  // reloj en cada fotograma (al reanudar se descongela cuando el audio ya vuelve a correr).
  const [pausado, setPausado] = useState(false)
  const [terminado, setTerminado] = useState(false)
  const pausaRef = useRef(false)
  const congelado = useRef(false)
  const fichaPausa = useRef(0)
  const motor = useMemo(() => crearMotorSonido(GUION_SONIDO), [])
  // Modo ligero: se decide midiendo los primeros segundos y se mantiene (también al repetir).
  const [ligero, setLigero] = useState(false)
  const ligeroRef = useRef(false)
  // Medidor de fotogramas: solo existe con `fps=1` en el hash (sin él no se registra nada)
  const medidor = useMemo(() => activo && leerMedidor(), [activo])
  const fpsRef = useRef<HTMLSpanElement>(null)
  const [informeFps, setInformeFps] = useState<FilaFps[] | null>(null)
  const [copiado, setCopiado] = useState(false)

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

  // Precarga de todas las imágenes al montar (también en la vista del orador y en las miniaturas),
  // para que nada aparezca a medio llegar; las stories van primero.
  useEffect(() => {
    PRECARGA.forEach(precargar)
  }, [])

  useEffect(() => motor.alCambiarEstado(setAudio), [motor])

  const fijarPausa = useCallback(
    (v: boolean) => {
      if (pausaRef.current === v) return
      pausaRef.current = v
      setPausado(v)
      const ficha = ++fichaPausa.current
      if (v) {
        congelado.current = true
        void motor.pausar(true)
      } else {
        // El reloj sigue cuando el audio ya corre (o a los 300 ms como mucho), para no desincronizarse
        motor.pausar(false).then(() => {
          if (fichaPausa.current === ficha) congelado.current = false
        })
      }
    },
    [motor],
  )
  const alternarPausa = useCallback(() => fijarPausa(!pausaRef.current), [fijarPausa])

  // Reloj + sonido: arranca desde 0 al activarse (o al repetir); se para al desactivarse.
  // El tiempo se acumula fotograma a fotograma y no avanza mientras está congelado (pausa).
  useEffect(() => {
    pausaRef.current = false
    congelado.current = false
    fichaPausa.current++
    setPausado(false)
    setTerminado(false)
    setInformeFps(null)
    setCopiado(false)
    if (!activo) {
      t.set(POSTER)
      setEscena(indiceEscena(POSTER))
      return
    }
    t.set(0)
    setEscena(0)
    let vivo = true
    motor.iniciar().then((e) => {
      if (!vivo) return
      setAudio(e)
      // Si se pausó mientras se abría el audio, se suspende ya
      if (pausaRef.current) void motor.pausar(true)
    })
    let raf = 0
    let s = 0
    let antes = 0
    // Medición de fotogramas en los primeros MEDICION_MS de reproducción (sin contar las pausas)
    let midiendo = !ligeroRef.current && !reduce
    let fotogramas = -1 // el primero solo marca el arranque
    let medido = 0
    const registro = medidor
      ? crearRegistroFps((texto) => {
          if (fpsRef.current) fpsRef.current.textContent = texto
        })
      : null
    const tick = (ahora: number) => {
      if (!congelado.current) {
        const dt = Math.max(0, ahora - antes)
        if (registro) registro.fotograma(Math.min(s + dt / 1000, TOTAL), dt)
        if (midiendo) {
          if (fotogramas >= 0) medido += dt
          fotogramas++
          if (medido >= MEDICION_MS) {
            midiendo = false
            if ((fotogramas * 1000) / medido < FPS_MINIMO) {
              ligeroRef.current = true
              setLigero(true)
            }
          }
        }
        s = Math.min(s + dt / 1000, TOTAL)
        t.set(s)
        motor.actualizar(s)
        const i = indiceEscena(s)
        setEscena((prev) => (prev === i ? prev : i))
      }
      antes = ahora
      if (s < TOTAL) raf = requestAnimationFrame(tick)
      else {
        // Fin: el cierre se queda quieto y el espacio vuelve a avanzar de diapositiva
        pausaRef.current = false
        setPausado(false)
        setTerminado(true)
        if (registro) {
          const filas = registro.filas()
          console.table(filas)
          setInformeFps(filas)
        }
      }
    }
    // Si las stories aún no han llegado por la red, se espera como mucho ESPERA_STORIES
    // (mientras, se ve el negro del arranque).
    Promise.race([Promise.all(STORIES.map((n) => precargar(img(n)))), esperar(ESPERA_STORIES)]).then(() => {
      if (!vivo) return
      antes = performance.now()
      raf = requestAnimationFrame(tick)
    })
    return () => {
      vivo = false
      cancelAnimationFrame(raf)
      motor.detener()
    }
    // `reduce` no reinicia el reloj: solo decide si se mide (con movimiento reducido no hay zooms)
  }, [activo, ciclo, t, motor, medidor])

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

  // Espacio: pausa y reanuda mientras el anuncio está activo y no ha terminado. Se escucha en fase
  // de captura en `window`, antes que el manejador de la presentación, y se corta ahí (no avanza
  // de diapositiva). También se corta el keyup para que no «pulse» un botón que tenga el foco.
  useEffect(() => {
    if (!activo || terminado) return
    const esEspacio = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.key !== ' ' && e.code !== 'Space')) return false
      const el = e.target as HTMLElement | null
      return !(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable))
    }
    const onDown = (e: KeyboardEvent) => {
      if (!esEspacio(e)) return
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) alternarPausa()
    }
    const onUp = (e: KeyboardEvent) => {
      if (!esEspacio(e)) return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', onDown, true)
    window.addEventListener('keyup', onUp, true)
    return () => {
      window.removeEventListener('keydown', onDown, true)
      window.removeEventListener('keyup', onUp, true)
    }
  }, [activo, terminado, alternarPausa])

  const enMesa = escena <= 3 // entrada, scroll, anuncio, toque
  const enMar = escena >= 2 && escena <= 7 // se monta oculto desde «anuncio» para que esté listo al cruzar
  const enSalon = escena >= 4 && escena <= 6 // pide (oculto) → abordo → aviso (sale)
  const enBarra = escena >= 6 // aviso (oculto) → recoge → cierre (de fondo)
  const enCierre = escena >= 7 // se monta en «recoge» para pre-pintarlo antes de verse

  const cortar = {
    onPointerDown: (e: { stopPropagation(): void }) => e.stopPropagation(),
    onMouseDown: (e: { stopPropagation(): void }) => e.stopPropagation(),
    onKeyDown: (e: { stopPropagation(): void }) => e.stopPropagation(),
  }

  return (
    <MotionConfig reducedMotion="user">
      <Reloj.Provider value={t}>
        <Reducido.Provider value={reduce}>
          <section
            ref={raiz}
            className={`am-raiz${ligero ? ' am-ligero' : ''}`}
            data-ligero={ligero ? '' : undefined}
            aria-label="Anuncio animado de FredOnBoard"
          >
            <p className="am-sr">
              Miércoles, 7:10: la mañana antes de viajar. Un móvil cae sobre una mesa y alguien hace scroll hasta un anuncio de FredOnBoard. Toca «Pide ya»: pide
              café y bocadillo antes de embarcar en el Bajamar Express y lo paga. El barco zarpa; en el salón, una
              pasajera sigue sentada en su butaca mientras su pedido está en preparación. El móvil le avisa cuando
              está listo y en la cafetería, sin colas, enseña el QR, el lector lo valida («Entregado») y la bandeja con
              el café y el bocadillo se desliza hacia ella. Pide sin levantarte. Recoge sin colas.
            </p>
            <div
              className="am-escenario"
              aria-hidden="true"
              style={{ transform: `translate(-50%, -50%) scale(${k})`, visibility: k ? 'visible' : 'hidden' }}
            >
              <div key={`${ciclo}-${activo ? 1 : 0}`} className="am-capa">
                {enMar && <Mar />}
                {enSalon && <Salon />}
                {enBarra && <Barra />}
                {enMesa && <Mesa />}
                <Cortinilla />
                {escena >= 5 && escena <= 7 && <VeloBlanco />}
                {escena >= 4 && escena <= 7 && <Rotulos />}
                {enCierre && <Cierre />}
              </div>
            </div>

            {medidor && (
              <div className="am-fps" aria-hidden="true">
                <span ref={fpsRef}>— fps</span>
              </div>
            )}
            {medidor && informeFps && (
              <div
                className="am-fps-informe"
                role="dialog"
                aria-label="Informe de fotogramas"
                onClick={(e) => e.stopPropagation()}
                {...cortar}
              >
                <div className="am-fps-cab">
                  <b>
                    Segundos por debajo de {FPS_TABLA} fps: {informeFps.filter((f) => f.fps < FPS_TABLA).length} de {informeFps.length}
                  </b>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      void copiarTexto(textoTablaFps(informeFps)).then(setCopiado)
                    }}
                    {...cortar}
                  >
                    {copiado ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>s</th>
                      <th>escena</th>
                      <th>fps</th>
                      <th>peor (ms)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {informeFps
                      .filter((f) => f.fps < FPS_TABLA)
                      .map((f) => (
                        <tr key={f.segundo}>
                          <td>{f.segundo}</td>
                          <td>{f.escena}</td>
                          <td>{f.fps}</td>
                          <td>{f.peorMs}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            {activo && pausado && (
              <div className="am-pausa" role="status">
                ⏸ En pausa · espacio para seguir
              </div>
            )}

            <div className="am-controles">
              {activo && audio === 'bloqueado' && !silencio && !pausado && (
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
              {activo && (
                <button
                  type="button"
                  className="am-boton"
                  aria-label={pausado ? 'Reanudar (espacio)' : 'Pausar (espacio)'}
                  aria-pressed={pausado}
                  title={terminado ? 'El anuncio ha terminado' : pausado ? 'Reanudar (espacio)' : 'Pausar (espacio)'}
                  disabled={terminado}
                  onClick={(e) => {
                    e.stopPropagation()
                    alternarPausa()
                  }}
                  {...cortar}
                >
                  ⏯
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

/**
 * Imagen de campaña robusta: invisible hasta que carga (nada de icono de imagen rota mientras
 * llega por la red); si falla, reintenta una vez con `?r=1` y, si vuelve a fallar, pinta un fondo de
 * marca (degradado azul con el logotipo de texto) o el `respaldo` que se le pase.
 */
function ImgCampana({ src, alt = '', className, respaldo }: { src: string; alt?: string; className?: string; respaldo?: ReactNode }) {
  const [intento, setIntento] = useState(0) // 0: original · 1: reintento · 2: fallo
  const [cargada, setCargada] = useState(false)
  // Si ya estaba en caché, el navegador puede tenerla completa antes de que llegue onLoad
  const ref = useCallback((el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth > 0) setCargada(true)
  }, [])
  if (intento >= 2) {
    return (
      <span className={`am-img-fallo${className ? ` ${className}` : ''}`} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
        {respaldo ?? (
          <b>
            Fred<span>OnBoard</span>
          </b>
        )}
      </span>
    )
  }
  return (
    <img
      key={intento}
      ref={ref}
      src={intento ? conReintento(src) : src}
      alt={alt}
      className={className}
      decoding="async"
      style={{ opacity: cargada ? 1 : 0, transition: 'opacity .25s ease-out' }}
      onLoad={() => setCargada(true)}
      onError={() => {
        setCargada(false)
        setIntento((i) => i + 1)
      }}
    />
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
  cantos?: MotionValue<'inherit' | 'hidden'>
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

/**
 * Punto de contacto (como en los vídeos de producto): sustituye a la mano dibujada, que no resultaba creíble.
 * Mismo marco que tenía la mano (250×760) para no tocar el resto: el centro del punto está en la «yema», (70, 6).
 * La altura sobre el cristal ya la da el transform 3D del contenedor (al levantarse se ve más grande y se desvanece).
 */
function Mano() {
  const uid = useId().replace(/:/g, '')
  return (
    <svg className="m3-mano-svg" viewBox="0 0 250 760" width="250" height="760">
      <defs>
        <radialGradient id={`${uid}t`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".95" />
          <stop offset=".55" stopColor="#ffffff" stopOpacity=".55" />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".15" />
        </radialGradient>
      </defs>
      <circle cx="70" cy="6" r="38" fill="rgba(7,28,69,.18)" />
      <circle cx="70" cy="6" r="30" fill={`url(#${uid}t)`} stroke="rgba(11,52,120,.45)" strokeWidth="3" />
    </svg>
  )
}

/* ═════════════════════════ Escenas 1–4: la mesa ═════════════════════════ */

function Mesa() {
  const reduce = useContext(Reducido)
  const visible = useT((v) => (v < P0 - 0.45 ? 'inherit' : 'hidden'))

  // Pose del móvil en el mundo
  const pose = useT((v) => {
    if (reduce) return `translate3d(0px, 0px, ${GROSOR / 2 + 1.5}px) rotateZ(-8deg)`
    return `translate3d(0px, ${fCaeY(v)}px, ${GROSOR / 2 + 1.5 + fCaeZ(v)}px) rotateX(${fCaeRX(v)}deg) rotateY(${fCaeRY(v)}deg) rotateZ(${fCaeRZ(v)}deg)`
  })
  const mundo = useT((v) =>
    reduce ? 'translateZ(0px) rotateX(34deg)' : `translateZ(${fCamZ(v)}px) rotateX(${fCamRX(v)}deg)`,
  )
  const reflejo = useT((v) => (reduce ? 0 : -(fCaeRZ(v) + 8) * 10 + (fCamRX(v) - 34) * 5 + fCaeRX(v) * 3))
  // Desde PLANO_A la escena 3D (mesa, canto, feed) se apaga y el zoom lo hacen las réplicas planas: la
  // mesa (aquí) y la cara del móvil con el splash (en la cortinilla, por encima). La réplica de la mesa
  // se pinta a resolución Z_MESA y se pre-pinta con opacidad 0,001 (a escala 1 durante PRE_MESA).
  const camara3d = useT((v) => (!reduce && v >= PLANO_A ? 'hidden' : 'inherit'))
  const planoVis = useT((v) => (v >= PRE_MESA[0] ? 'inherit' : 'hidden'))
  const planoO = useT((v) => (v >= PLANO_A ? 1 : 0.001))
  const zoomMesa = useT((v) =>
    transformHD(v < PRE_MESA[1] ? Z_MESA : Math.min(Z_MESA, escalaMesaPlano(escalaMesa(fCamZ(v)))), Z_MESA),
  )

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
  const intro = useT(fPenumbra)

  return (
    <motion.div className="am-capa m3-mesa" style={{ visibility: visible, zIndex: 2 }}>
      <motion.div className="m3-camara" style={{ visibility: camara3d }}>
        <motion.div className="m3-mundo" style={{ transform: mundo }}>
          <Atrezo />
          <motion.i className="m3-sombra" style={{ transform: sombra, opacity: sombraO }} />
          <motion.i className="m3-sombra-contacto" style={{ transform: contactoT, opacity: contacto }} />
          <div className="m3-ancla">
            <Movil3D
              pose={pose}
              reflejo={reflejo}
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
      </motion.div>

      {/* Réplica plana de la mesa para el zoom (encima de la escena 3D: con opacidad 0,001 hasta PLANO_A,
          así se pinta sin que la tape nada; desde PLANO_A la escena 3D se apaga y queda esta) */}
      {!reduce && (
        <motion.div className="am-capa" style={{ visibility: planoVis, opacity: planoO }}>
          <CapaHD z={Z_MESA} transform={zoomMesa}>
            <Atrezo />
            <i className="m3-sombra" style={{ transform: 'translate(14px, 22px)', opacity: 0.85, willChange: 'auto' }} />
            <i className="m3-sombra-contacto" style={{ opacity: 0.9 }} />
          </CapaHD>
        </motion.div>
      )}

      {/* Luz de ventana y viñeteado (se apagan al entrar en la pantalla) */}
      <motion.div className="am-capa m3-luz-mesa" style={{ opacity: luz }} />
      <motion.div className="am-capa m3-negro" style={{ opacity: intro }} />
      <RotuloApertura />
    </motion.div>
  )
}

/** Objetos sobre la mesa (los comparten la escena 3D y su réplica plana). */
function Atrezo() {
  return (
    <>
      <div className="m3-superficie" />
      <Billete />
      <Estuche />
      <Despertador />
    </>
  )
}

/** Rótulo de cine de la apertura, sobre la mesa en penumbra. */
function RotuloApertura() {
  const reduce = useContext(Reducido)
  const o = useT(fRotuloAp)
  const vis = useT((v) => (v < ROTULO_AP.sale + 0.05 ? 'inherit' : 'hidden'))
  const y = useT((v) => (reduce ? 0 : (1 - rampa(ROTULO_AP.entra, ROTULO_AP.entra + 1, easeOut)(v)) * 16))
  // Deriva lenta, como un título sobre plano fijo: se aleja (1 → 0,966) en vez de acercarse, así la
  // capa (con will-change) se rasteriza a escala 1 y nunca se amplía
  const s = useT((v) => (reduce ? 1 : 1 - 0.034 * rampa(0, ROTULO_AP.sale, lineal)(v)))
  const linea = useT((v) => rampa(ROTULO_AP.entra + 0.3, ROTULO_AP.entra + 1.2, easeOut)(v))
  return (
    <motion.div className="am-capa m3-apertura" style={{ opacity: o, visibility: vis }}>
      <motion.div className="m3-apertura-in" style={{ y, scale: s }}>
        <h2>Miércoles, 7:10</h2>
        <motion.i style={{ scaleX: linea }} />
        <p>La mañana antes de viajar</p>
      </motion.div>
    </motion.div>
  )
}

/** Despertador de viaje sobre la mesa, visto desde arriba: marca las 7:10 (como el rótulo). */
function Despertador() {
  // 7:10 → horaria a 7 × 30° + 10 × 0,5° = 215°; minutero a 60°
  return (
    <div className="m3-despertador">
      <svg viewBox="0 0 160 160" width="160" height="160">
        <circle cx="80" cy="80" r="78" fill={NAVY} />
        <circle cx="80" cy="80" r="66" fill="#f7f5ef" />
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x="78" y="18" width="4" height={i % 3 === 0 ? 14 : 8} rx="2" fill={NAVY_OSC} transform={`rotate(${i * 30} 80 80)`} />
        ))}
        <rect x="76" y="44" width="8" height="42" rx="4" fill={NAVY_OSC} transform="rotate(215 80 80)" />
        <rect x="77.5" y="26" width="5" height="60" rx="2.5" fill={NAVY_OSC} transform="rotate(60 80 80)" />
        <circle cx="80" cy="80" r="7" fill={AMARILLO} />
      </svg>
    </div>
  )
}

/**
 * Cara frontal plana del móvil (bisel, pantalla, isla y cristal), sin canto: la réplica 2D que se
 * escala en los zooms. Ocupa el mismo rectángulo que el móvil 3D centrado en el lienzo.
 */
function MovilPlano({ reflejo = 0, children }: { reflejo?: number; children: ReactNode }) {
  return (
    <div className="m3-movil-plano">
      <div className="m3-pantalla">
        <div className="m3-scr">{children}</div>
      </div>
      <i className="m3-isla" />
      <div className="m3-cristal">
        <i className="m3-reflejo" style={{ transform: `translateX(${reflejo}px)` }} />
      </div>
    </div>
  )
}

/**
 * Capa pintada a resolución `z` (CSS `zoom`: letras y SVG se rasterizan a ese tamaño) con un transform
 * que la devuelve a su sitio con escala ≤ 1 (ver transformHD). El contenido se coloca en coordenadas
 * del lienzo a escala 1, como cualquier `am-capa`.
 */
function CapaHD({ z, transform, children }: { z: number; transform: MotionValue<string>; children: ReactNode }) {
  return (
    <motion.div className="am-capa m3-hd" style={{ transform }}>
      <div className="m3-hd-in" style={{ zoom: z }}>
        {children}
      </div>
    </motion.div>
  )
}

/** Líneas de velocidad, dibujadas ya a escala `k` desde el centro (su tamaño final). */
function LineasVelocidad({ semilla, k = 1 }: { semilla: number; k?: number }) {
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
    <svg className="am-capa" viewBox="0 0 1920 1080" style={{ overflow: 'visible' }}>
      {lineas.map((l, i) => (
        <line
          key={i}
          x1={960 + Math.cos(l.a) * l.r0 * k}
          y1={540 + Math.sin(l.a) * l.r0 * 0.75 * k}
          x2={960 + Math.cos(l.a) * l.r1 * k}
          y2={540 + Math.sin(l.a) * l.r1 * 0.75 * k}
          stroke="#fff"
          strokeOpacity={l.o}
          strokeWidth={l.w * k}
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
  const feedVis = useT((v) => (v > T0 + 0.9 ? 'hidden' : 'inherit'))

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
      <small>Fred. Olsen Express · Bajamar Express</small>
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

/* ───────── Publicaciones del feed: genéricas y variadas, dibujadas en SVG (sin marcas ni imágenes) ───────── */

type TipoPost = 'playa' | 'comida' | 'perro' | 'concierto' | 'teide' | 'cita' | 'cumple'
type Publicacion = { usuario: string; color: string; lugar?: string; tipo: TipoPost; variante?: number; likes: string; texto: string }

/** Una por post del feed (las 8 de antes del anuncio y las 2 de después). */
const PUBLICACIONES: Publicacion[] = [
  { usuario: 'laura.gc', color: '#e8875b', lugar: 'Las Teresitas', tipo: 'playa', likes: '1.284', texto: 'Ni filtro ni nada. Qué atardecer' },
  { usuario: 'josemi_tf', color: '#4f9b7d', lugar: 'La Laguna', tipo: 'comida', likes: '342', texto: 'Papas con mojo de la abuela. Domingo perfecto' },
  { usuario: 'nere.perez', color: '#8b74c4', tipo: 'perro', likes: '2.017', texto: 'Toby ha descubierto la playa y no quiere irse' },
  { usuario: 'dani_lpa', color: '#d1a73a', lugar: 'Santa Cruz', tipo: 'concierto', likes: '896', texto: 'Anoche fue brutal. Todavía sin voz' },
  { usuario: 'aitana.mrz', color: '#5d7fbf', lugar: 'Parque Nacional del Teide', tipo: 'teide', likes: '3.451', texto: 'El Teide nevado. Mereció el madrugón' },
  { usuario: 'frasesdelunes', color: '#c2417a', tipo: 'cita', likes: '5.902', texto: 'Guárdalo para el lunes' },
  { usuario: 'carmen_rguez', color: '#f58529', tipo: 'cumple', likes: '127', texto: '31 velas y las mismas ganas. Gracias a todos' },
  { usuario: 'yeray.surf', color: '#2a9fd6', lugar: 'El Médano', tipo: 'playa', variante: 1, likes: '764', texto: 'Última sesión antes de currar' },
  { usuario: 'marta.bc', color: '#3f8f6b', lugar: 'Garachico', tipo: 'comida', variante: 1, likes: '518', texto: 'Aquí se viene a comer' },
  { usuario: 'pablo.hdez', color: '#7a5bd1', tipo: 'perro', variante: 1, likes: '1.102', texto: 'Lunes de siesta' },
]
const iniciales = (u: string) =>
  u
    .split(/[._]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')

const HISTORIAS = [
  { usuario: 'Tu historia', color: '#9aa7bd', ini: '+' },
  { usuario: 'laura.gc', color: '#e8875b' },
  { usuario: 'josemi_tf', color: '#4f9b7d' },
  { usuario: 'aitana.mrz', color: '#5d7fbf' },
  { usuario: 'dani_lpa', color: '#d1a73a' },
]

function Historias() {
  return (
    <div className="fd-historias">
      {HISTORIAS.map((h, i) => (
        <div key={h.usuario} className={`fd-historia${i === 0 ? ' propia' : ''}`}>
          <i>
            <em style={{ background: h.color }}>{h.ini ?? iniciales(h.usuario)}</em>
          </i>
          <span>{h.usuario}</span>
        </div>
      ))}
    </div>
  )
}

function Post({ alto, i }: { alto: number; i: number }) {
  const p = PUBLICACIONES[i % PUBLICACIONES.length]
  return (
    <div className="fd-post">
      <div className="fd-post-cab">
        <i style={{ background: p.color }}>{iniciales(p.usuario)}</i>
        <span>
          <b>{p.usuario}</b>
          {p.lugar && <small>{p.lugar}</small>}
        </span>
        <em>···</em>
      </div>
      <div className="fd-post-img" style={{ height: alto }}>
        <IlustracionPost tipo={p.tipo} variante={p.variante ?? 0} />
      </div>
      <div className="fd-post-acc">
        <IconoCorazon />
        <svg viewBox="0 0 24 24" width="24" height="24" className="fd-ico">
          <path d="M4 12a8 8 0 1 1 3.5 6.6L4 20l1.3-3.4A8 8 0 0 1 4 12z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        <IconoAvion />
      </div>
      <div className="fd-post-txt">
        <b>{p.likes} Me gusta</b>
        <span>
          <b>{p.usuario}</b> {p.texto}
        </span>
      </div>
    </div>
  )
}

/**
 * Ilustración de una publicación en un lienzo de 100 × 100 que se recorta para cubrir el hueco
 * (`slice`): lo importante queda en el cuadrado central de 80 × 80.
 */
function IlustracionPost({ tipo, variante }: { tipo: TipoPost; variante: number }) {
  const uid = useId().replace(/:/g, '')
  const g = (n: string) => `url(#${uid}${n})`
  let cuerpo: ReactNode
  if (tipo === 'playa') {
    const dia = variante === 1
    cuerpo = (
      <>
        <defs>
          <linearGradient id={`${uid}c`} x1="0" y1="0" x2="0" y2="1">
            {dia ? (
              <>
                <stop offset="0" stopColor="#4aa3e8" />
                <stop offset="1" stopColor="#d7efff" />
              </>
            ) : (
              <>
                <stop offset="0" stopColor="#4b3f8f" />
                <stop offset=".45" stopColor="#e2687a" />
                <stop offset="1" stopColor="#ffc46e" />
              </>
            )}
          </linearGradient>
          <linearGradient id={`${uid}m`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={dia ? '#2b8ed6' : '#5b4f8f'} />
            <stop offset="1" stopColor={dia ? '#15609e' : '#26305f'} />
          </linearGradient>
        </defs>
        <rect width="100" height="60" fill={g('c')} />
        <circle cx={dia ? 74 : 50} cy={dia ? 26 : 58} r={dia ? 7 : 12} fill={dia ? '#fff6c4' : '#ffe4a0'} />
        <rect y="58" width="100" height="24" fill={g('m')} />
        {dia ? (
          <>
            <path d="M18 70 L30 52 L31 70 Z" fill="#fff" />
            <path d="M15 71 H35" stroke="#123c6b" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M8 64 q6 -2 12 0 M60 66 q8 -2 16 0 M40 75 q8 -2 16 0" stroke="#e8f6ff" strokeWidth="1" fill="none" opacity=".8" />
          </>
        ) : (
          <>
            <rect x="40" y="61" width="20" height="1.6" rx=".8" fill="#ffd38a" opacity=".85" />
            <rect x="36" y="65" width="28" height="1.6" rx=".8" fill="#ffd38a" opacity=".6" />
            <rect x="42" y="69" width="16" height="1.6" rx=".8" fill="#ffd38a" opacity=".5" />
            <rect x="38" y="74" width="24" height="1.6" rx=".8" fill="#ffd38a" opacity=".35" />
          </>
        )}
        <rect y="80" width="100" height="20" fill={dia ? '#f3dcae' : '#d9a878'} />
        <path d="M0 81 q12 -3 25 0 t25 0 t25 0 t25 0 V84 H0 Z" fill="#fff" opacity=".75" />
      </>
    )
  } else if (tipo === 'comida') {
    // Papas arrugadas con mojo rojo y verde, en un plato visto desde arriba
    const papas: [number, number, number][] = [
      [40, 40, -20],
      [55, 36, 15],
      [63, 48, -35],
      [47, 52, 30],
      [35, 54, 10],
      [56, 60, -10],
      [44, 64, 40],
    ]
    cuerpo = (
      <>
        <rect width="100" height="100" fill={variante === 1 ? '#c58a5a' : '#b97b4b'} />
        {[14, 30, 46, 62, 78, 94].map((y) => (
          <rect key={y} y={y} width="100" height=".8" fill="#000" opacity=".12" />
        ))}
        <circle cx="50" cy="50" r="31" fill="#f8f6f1" />
        <circle cx="50" cy="50" r="25" fill="none" stroke="#e4e0d6" strokeWidth="1" />
        {papas.map(([x, y, r], k) => (
          <g key={k} transform={`rotate(${r} ${x} ${y})`}>
            <ellipse cx={x} cy={y} rx="7.5" ry="5.6" fill="#c99a48" />
            <path d={`M${x - 5} ${y - 1} q2 -2 4 0 t4 0 M${x - 3} ${y + 2} q2 -1.5 4 0`} stroke="#8a6326" strokeWidth=".7" fill="none" />
            <circle cx={x + 2} cy={y - 2.5} r=".7" fill="#fff" />
            <circle cx={x - 3} cy={y + 1} r=".6" fill="#fff" />
          </g>
        ))}
        <circle cx="21" cy="82" r="9" fill="#f8f6f1" />
        <circle cx="21" cy="82" r="6.8" fill="#b8341f" />
        <circle cx="79" cy="82" r="9" fill="#f8f6f1" />
        <circle cx="79" cy="82" r="6.8" fill="#6f9a2c" />
        <circle cx="19" cy="80" r="1.4" fill="#e8664a" opacity=".7" />
        <circle cx="77" cy="80" r="1.4" fill="#a6c85a" opacity=".7" />
      </>
    )
  } else if (tipo === 'perro') {
    const pelo = variante === 1 ? '#3d3530' : '#b07445'
    const oreja = variante === 1 ? '#231d1a' : '#7a4a28'
    cuerpo = (
      <>
        <rect width="100" height="100" fill={variante === 1 ? '#bfe0d6' : '#ffd79c'} />
        <circle cx="82" cy="18" r="22" fill="#fff" opacity=".25" />
        <ellipse cx="50" cy="90" rx="28" ry="20" fill={pelo} />
        <rect x="35" y="70" width="30" height="5" rx="2.5" fill="#e0453a" />
        <circle cx="50" cy="77" r="2.6" fill="#ffcc00" />
        <ellipse cx="31" cy="42" rx="7" ry="14" fill={oreja} transform="rotate(24 31 42)" />
        <ellipse cx="69" cy="42" rx="7" ry="14" fill={oreja} transform="rotate(-24 69 42)" />
        <circle cx="50" cy="50" r="20" fill={pelo} />
        <ellipse cx="50" cy="59" rx="10.5" ry="8.5" fill="#f3dcc0" />
        <ellipse cx="50" cy="66.5" rx="3.4" ry="4" fill="#f07a8a" />
        <ellipse cx="50" cy="55.5" rx="3.8" ry="2.7" fill="#2b1a10" />
        <path d="M46 60 q4 3 8 0" stroke="#2b1a10" strokeWidth="1" fill="none" strokeLinecap="round" />
        <circle cx="42.5" cy="46" r="2.5" fill="#2b1a10" />
        <circle cx="57.5" cy="46" r="2.5" fill="#2b1a10" />
        <circle cx="43.3" cy="45.2" r=".8" fill="#fff" />
        <circle cx="58.3" cy="45.2" r=".8" fill="#fff" />
      </>
    )
  } else if (tipo === 'concierto') {
    const focos: [number, string][] = [
      [18, '#ff3fa4'],
      [40, '#36d6ff'],
      [62, '#ffd23f'],
      [84, '#9b5cff'],
    ]
    const destellos: [number, number][] = [
      [12, 30],
      [30, 22],
      [70, 26],
      [88, 34],
      [52, 16],
    ]
    cuerpo = (
      <>
        <defs>
          <radialGradient id={`${uid}e`} cx="50%" cy="100%" r="70%">
            <stop offset="0" stopColor="#ff7ad0" stopOpacity=".55" />
            <stop offset="1" stopColor="#ff7ad0" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="100" height="100" fill="#140b2e" />
        {focos.map(([x, c], k) => (
          <polygon key={x} points={`${x},6 ${x - 16 + k * 5},92 ${x + 4 + k * 5},92`} fill={c} opacity=".38" />
        ))}
        {focos.map(([x, c]) => (
          <circle key={x} cx={x} cy="7" r="2.4" fill={c} />
        ))}
        <rect y="55" width="100" height="45" fill={g('e')} />
        {destellos.map(([x, y], k) => (
          <circle key={k} cx={x} cy={y} r="1.6" fill="#fff" opacity=".5" />
        ))}
        <path
          d="M0 100 V84 q4 -6 8 0 q3 -7 8 -1 q4 -6 9 0 q4 -7 9 -1 q4 -6 9 0 q4 -7 9 -1 q4 -6 9 0 q4 -7 9 -1 q4 -6 9 0 q4 -7 9 -1 q3 -5 4 -2 V100 Z"
          fill="#05030c"
        />
        <path d="M24 82 L20 66 M66 81 L71 64" stroke="#05030c" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="69.5" y="60" width="3.6" height="5.6" rx=".8" fill="#e9f3ff" transform="rotate(15 71 63)" />
      </>
    )
  } else if (tipo === 'teide') {
    cuerpo = (
      <>
        <defs>
          <linearGradient id={`${uid}c`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3f86d8" />
            <stop offset="1" stopColor="#cfe6fa" />
          </linearGradient>
          <linearGradient id={`${uid}t`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8a6a5a" />
            <stop offset="1" stopColor="#4d3a33" />
          </linearGradient>
        </defs>
        <rect width="100" height="100" fill={g('c')} />
        <path d="M-5 78 L30 46 L44 30 L50 27 L56 30 L70 46 L105 78 Z" fill={g('t')} />
        <path d="M44 30 L50 27 L56 30 L61 37 L57 36 L54 40 L50 35 L46 40 L43 36 L39 37 Z" fill="#fff" />
        <path d="M30 46 L36 41 L39 44 L34 47 Z M70 46 L64 41 L61 44 L66 47 Z" fill="#fff" opacity=".85" />
        <ellipse cx="22" cy="72" rx="20" ry="4" fill="#fff" opacity=".85" />
        <ellipse cx="80" cy="74" rx="22" ry="4.5" fill="#fff" opacity=".85" />
        <path d="M0 100 V80 Q25 72 50 80 T100 78 V100 Z" fill="#5f4a3a" />
        <path d="M0 100 V88 Q30 82 60 90 T100 86 V100 Z" fill="#3a5a3a" />
      </>
    )
  } else if (tipo === 'cita') {
    cuerpo = (
      <>
        <rect width="100" height="100" fill="#2f5d50" />
        <text x="50" y="31" textAnchor="middle" fontSize="22" fontFamily="Georgia, serif" fill="#ffcc6b">
          {'“'}
        </text>
        <g fontFamily="Georgia, 'Times New Roman', serif" fontSize="8.4" fill="#fff" textAnchor="middle">
          <text x="50" y="42">Que el café sea</text>
          <text x="50" y="53">fuerte y el lunes,</text>
          <text x="50" y="64">corto.</text>
        </g>
        <rect x="44" y="72" width="12" height=".8" fill="#ffcc6b" />
      </>
    )
  } else {
    // Cumpleaños: tarta con velas y confeti
    const confeti: [number, number, string, number][] = [
      [14, 16, '#ff6fa3', 20],
      [30, 10, '#ffcc00', -30],
      [70, 12, '#4fc3f7', 40],
      [86, 22, '#8bc34a', -15],
      [20, 34, '#4fc3f7', 60],
      [80, 38, '#ff6fa3', 10],
      [12, 60, '#8bc34a', -40],
      [88, 62, '#ffcc00', 25],
    ]
    cuerpo = (
      <>
        <rect width="100" height="100" fill="#ffe6ee" />
        {confeti.map(([x, y, c, r], k) => (
          <rect key={k} x={x} y={y} width="4" height="1.8" fill={c} transform={`rotate(${r} ${x} ${y})`} />
        ))}
        <ellipse cx="50" cy="80" rx="30" ry="5" fill="#fff" />
        <rect x="27" y="56" width="46" height="22" rx="3" fill="#f6d2a8" />
        <rect x="27" y="65" width="46" height="3" fill="#ff8fb1" />
        <path d="M27 58 V54 Q27 50 31 50 H69 Q73 50 73 54 V58 q-3 4 -6 0 t-6 0 t-6 0 t-6 0 t-6 0 t-6 0 t-6 0 t-4 0 Z" fill="#ff8fb1" />
        {[39, 50, 61].map((x) => (
          <g key={x}>
            <rect x={x - 1.2} y="38" width="2.4" height="12" rx="1" fill={x === 50 ? '#4fc3f7' : '#ffcc00'} />
            <ellipse cx={x} cy="34.5" rx="2" ry="3.2" fill="#ffb02e" />
            <ellipse cx={x} cy="35.3" rx="1" ry="1.8" fill="#fff3b0" />
          </g>
        ))}
      </>
    )
  }
  return (
    <svg className="fd-ilus" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
      {cuerpo}
    </svg>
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
        <ImgCampana src={img(STORIES[0])} />
        <motion.div className="fd-ad-capa" style={{ opacity: o2 }}>
          <ImgCampana src={img(STORIES[1])} />
        </motion.div>
        <motion.div className="fd-ad-capa" style={{ opacity: o3 }}>
          <ImgCampana src={img(STORIES[2])} />
        </motion.div>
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
          <small>Fred. Olsen Express · Bajamar Express</small>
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

/**
 * Cortinilla: fondo de marca + la cara plana del móvil con el splash. Entra sobre el final del zoom
 * de la mesa (a la misma escala con la que termina) y, al salir al mar, el fondo se funde mientras la
 * cara plana encoge con la pose del móvil del mar (traslación y escala) hasta CAMBIO_B, donde la
 * releva el móvil 3D con exactamente la misma pose.
 */
function Cortinilla() {
  const reduce = useContext(Reducido)
  // Con movimiento reducido: fundido de ida y vuelta de todo el bloque, con la cara a pantalla llena.
  const o = useT((v) => (reduce ? fCortinaReducida(v) : 1))
  const vis = useT((v) => ((reduce ? fCortinaReducida(v) > 0 : v >= PRE_CARA[0] && v < CAMBIO_B) ? 'inherit' : 'hidden'))
  const fondo = useT((v) => (reduce ? 1 : fCortinaEntra(v) * fCortinaFondo(v)))
  // La cara del móvil con el splash es la réplica plana del zoom desde PLANO_A (antes, pre-pintada con
  // opacidad 0,001: a escala 1 durante PRE_CARA y luego siguiendo ya el zoom, aún invisible).
  const caraO = useT((v) => (reduce || v >= PLANO_A ? 1 : 0.001))
  const movil = useT((v) => {
    if (reduce || v < PRE_CARA[1]) return transformHD(Z_CARA, Z_CARA)
    // Mientras dura el zoom, la cara sigue a la cámara de la mesa (termina justo en Z_CARA, escala 1)
    if (v < P0) return transformHD(Math.min(Z_CARA, escalaMesa(fCamZ(v) + Z_PANTALLA)), Z_CARA)
    // Al salir al mar encoge con la pose del móvil flotante (traslación y escala) hasta CAMBIO_B
    return transformHD(fBSC(v) * F_MAR, Z_CARA, fBX(v) * F_MAR, fBY(v) * F_MAR)
  })
  const veloO = useT(fVeloO)
  const veloVis = useT((v) => (fVeloO(v) > 0 ? 'inherit' : 'hidden'))
  const veloS = useT((v) => fVeloS(v) / VELO_FIN)
  return (
    <motion.div className="am-capa m3-cortina" style={{ opacity: o, visibility: vis, zIndex: 3 }}>
      <motion.div className="am-capa m3-cortina-fondo" style={{ opacity: fondo }} />
      <motion.div className="am-capa" style={{ opacity: caraO }}>
        <CapaHD z={Z_CARA} transform={movil}>
          <MovilPlano reflejo={-250}>
            <Splash />
          </MovilPlano>
        </CapaHD>
      </motion.div>
      {/* Líneas de velocidad, por encima de la cara (dibujadas a su tamaño final; la capa crece hasta 1) */}
      {!reduce && (
        <motion.div className="am-capa m3-velocidad" style={{ opacity: veloO, visibility: veloVis }}>
          <motion.div className="am-capa" style={{ scale: veloS }}>
            <LineasVelocidad semilla={1} k={VELO_FIN} />
          </motion.div>
          <motion.div className="am-capa m3-velocidad-2" style={{ scale: veloS, opacity: 0.6 }}>
            <LineasVelocidad semilla={2} k={VELO_FIN * 1.35} />
          </motion.div>
        </motion.div>
      )}
    </motion.div>
  )
}

/* ═════════════════════════ El mar (pide, zarpa y aviso) ═════════════════════════ */

function Mar() {
  const reduce = useContext(Reducido)
  const visible = useT((v) => (marVisible(v, reduce) ? 'inherit' : 'hidden'))
  // Al entrar en el barco no hay zoom: las capas (ya compuestas) se desplazan en parallax con el
  // paneo (fPaneo) mientras entra el velo blanco. Con movimiento reducido, solo el velo (fundido).
  // Las olas se repiten cada 1920 px: el paneo entra en el módulo y no deja huecos.
  const paneo = (f: number) => (v: number) => (reduce ? 0 : -fPaneo(v) * f)
  const mar = (f: number, p: number, ancho = 1920) => (v: number) => (reduce ? 0 : -mod(desplazamientoMar(v) * f + fPaneo(v) * p, ancho))
  const xMontes = useT((v) => (reduce ? 0 : -desplazamientoMar(v) * 0.06 - fPaneo(v) * 0.15))
  const xLejos = useT(mar(0.3, 0.45))
  const xMedio = useT(mar(0.75, 0.9))
  const xCerca = useT(mar(1.6, 1.3))
  const xDestellos = useT(paneo(0.35))
  const ferryX = useT((v) => (reduce ? 0 : rampa(ZARPA, C0 + 1, lineal)(v) * 90 - fPaneo(v) * 0.8))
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
      <motion.div className="am-capa m3-destellos-capa" style={{ x: xDestellos }}>
        <Destellos />
      </motion.div>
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

      <motion.div className="m3-olas m3-olas-cerca" style={{ x: xCerca, y: olasY2, top: 930 }}>
        <Olas capa="cerca" />
      </motion.div>
      <div className="am-capa m3-luz-mar" />
    </motion.div>
  )
}

/** Rótulos grandes 01–04, por encima del mar y de los interiores. */
function Rotulos() {
  return (
    <div className="am-capa m3-rotulos" style={{ zIndex: 3 }}>
      {ROTULOS.map((r, i) => (
        <Rotulo key={i} n={i + 1} {...r} />
      ))}
    </div>
  )
}

const HALO_FIN = 1.4

/**
 * Velo blanco cálido de las transiciones mar → interior: un único plano liso (barato) que entra
 * barriendo desde la derecha con fundido y sale barriendo hacia la izquierda. Con movimiento reducido,
 * solo el fundido.
 */
function VeloBlanco() {
  const reduce = useContext(Reducido)
  const o = useT(fBlanco)
  const x = useT((v) => (reduce ? 0 : fBlancoX(v)))
  const vis = useT((v) => (fBlanco(v) > 0 ? 'inherit' : 'hidden'))
  return <motion.div className="m3-velo" style={{ opacity: o, x, visibility: vis, zIndex: 3 }} />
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
    const x = fBX(v) + jit * 7 - fPaneo(v) * 1.15 // el móvil está en primer plano: es lo que más se desplaza
    const y = fBY(v) + flota * Math.sin(v * 1.25) * 10
    const rx = fBRX(v) + flota * Math.sin(v * 0.9) * 1.5 + bal * Math.sin(ph * 1.9) * 2
    const ry = fBRY(v) + flota * Math.sin(v * 0.7 + 1) * 2
    const rz = fBRZ(v) + bal * Math.sin((ph * Math.PI * 2) / 3.4) * 3.6 + jit * 1.1
    return `translate3d(${x}px, ${y}px, ${fBZ(v)}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${fBSC(v)})`
  })
  // El reflejo arranca donde lo deja la cara plana de la cortinilla (−250) y vuelve a seguir el giro
  const reflejo = useT((v) => (reduce ? 0 : -fBRY(v) * 7 - fBRZ(v) * 6 - 250 * (1 - rampa(CAMBIO_B, CAMBIO_B + 0.9)(v))))
  // Sin canto mientras es enorme (12 capas menos que escalar)
  const cantos = useT((v) => (!reduce && fBSC(v) > 1.6 ? 'hidden' : 'inherit'))
  // Hasta CAMBIO_B manda la cara plana de la cortinilla; el 3D se enciende un poco antes, debajo
  const vis3d = useT((v) => (!reduce && v < CAMBIO_B - 0.2 ? 'hidden' : 'inherit'))
  // Sombra suave bajo el móvil (sobre el agua)
  const sombra = useT((v) => {
    const sc = reduce ? 0.86 : fBSC(v)
    const x = reduce ? 400 : fBX(v) - fPaneo(v) * 1.15
    return `translate(${x}px, ${(reduce ? 0 : fFlota(v) * Math.sin(v * 1.25) * 4) + 470 * sc}px) scale(${sc * (1 - (reduce ? 0 : fFlota(v)) * Math.sin(v * 1.25) * 0.06)})`
  })
  const sombraO = useT((v) => (reduce ? 0.5 : 0.55 * rampa(P0 + 1.2, P0 + 2.2)(v)))
  // Halo de aviso: dibujado a su tamaño final (×HALO_FIN) y crece de 0,9/HALO_FIN hasta 1
  const haloS = useT((v) => (0.9 + 0.5 * rampa(NOTI, NOTI + 1.3, easeOut)(v)) / HALO_FIN)
  const haloO = useT((v) => (reduce ? 0 : tramos([[NOTI, 0], [NOTI + 0.15, 0.7], [NOTI + 1.3, 0]])(v)))

  return (
    <>
      <motion.i className="m3-sombra-mar" style={{ transform: sombra, opacity: sombraO }} />
      <motion.div className="am-capa m3-camara-mar" style={{ visibility: vis3d }}>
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
  const vis = useT((v) => (v > rango[0] - 0.05 && v < rango[1] + 0.05 ? 'inherit' : 'hidden'))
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
      <Ap a={CAMBIO_B + 0.15} className="ap-item">
        <CafeIcono size={40} />
        <span>
          Café con leche canaria<small>Grande · leche entera</small>
        </span>
        <b>1,90 €</b>
      </Ap>
      <Ap a={CAMBIO_B + 0.4} className="ap-item">
        <BocadilloIcono size={54} />
        <span>
          Bocadillo de jamón y queso<small>Pan de leña</small>
        </span>
        <b>4,50 €</b>
      </Ap>
      <Ap a={P0 + 1.95} className="ap-recogida">
        <span>Recogida en la barra</span>
        <b>08:15</b>
      </Ap>
      <Ap a={P0 + 2.25} className="ap-total">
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

function Rotulo({ n, a, b, lado: ladoGuion, fijo, titulo, sub }: { n: number; a: number; b: number; lado: 'izq' | 'der'; fijo: boolean; titulo: string; sub: string }) {
  const reduce = useContext(Reducido)
  // Con movimiento reducido el móvil del mar no cambia de lado: sus rótulos van siempre a la
  // izquierda. Los de los interiores (`fijo`) mantienen su lado.
  const lado = reduce && !fijo ? 'izq' : ladoGuion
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
    // 26 trazos (antes 70): el reflejo se lee igual, con menos de la mitad de nodos
    return Array.from({ length: 26 }, () => {
      const y = HORIZONTE + 6 + Math.pow(r(), 1.6) * 330
      const d = (y - HORIZONTE) / 330
      const w = 16 + r() * 64 * (0.4 + d)
      const x = 1470 + (r() - 0.5) * (60 + d * 520)
      return { x, y, w, o: 0.25 + r() * 0.5 * (1 - d * 0.6) }
    })
  }, [])
  return (
    <svg className="am-capa m3-destellos" viewBox="0 0 1920 1080">
      {trazos.map((t, i) => (
        <rect key={i} x={t.x - t.w / 2} y={t.y} width={t.w} height={2.5} rx={1.25} fill="#fff1c0" opacity={t.o} />
      ))}
    </svg>
  )
}

/** Perfil de ola periódico (los periodos dividen 1920, así que la capa se repite sin costura). */
function perfil(y0: number, amps: [number, number, number][], ancho = 3840, paso = 24) {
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
      // 6 crestas (antes 9), con un vértice cada 24 px (antes 16)
      return Array.from({ length: 6 }, (_, i) => {
        const y = 12 + i * 15 + i * i * 1.2
        return { linea: `M${perfil(y, [[2 + i * 0.6, 6 + i * 2, i], [1.2, 13, i * 2]]).join(' L')}`, o: 0.18 + i * 0.045, w: 1.5 + i * 0.38 }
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

/* ═════════════════════════ Interiores: utilidades 3D ═════════════════════════ */

/** Plano de un mundo 3D: centrado en el ancla y colocado con `tf` (translate/rotate). */
function Plano({ w, h, tf, className, style, children }: { w: number; h: number; tf: string; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div className={`p3${className ? ` ${className}` : ''}`} style={{ ...style, width: w, height: h, left: -w / 2, top: -h / 2, transform: tf }}>
      {children}
    </div>
  )
}

/** Rectángulo redondeado como subtrayecto SVG (para recortar ventanas con evenodd). */
function rrect(x: number, y: number, w: number, h: number, r: number) {
  return `M${x + r} ${y} H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + h} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + h - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y} Z`
}

/* ═════════════════════════ Interior 1: salón del Bajamar Express ═════════════════════════ */

// Mundo del salón en px (≈ 280 px por metro). El ojo de la cámara está en y = 0 y mira hacia -z:
// las butacas miran a cámara, con el pasillo central delante.
const SL = { mitad: 760, suelo: 430, techo: -360, cerca: 420, fondo: -2860 }
const SL_LARGO = SL.cerca - SL.fondo // 3280
const SL_CZ = (SL.cerca + SL.fondo) / 2 // -1220
const SL_ALTO = SL.suelo - SL.techo // 790
const SL_CY = (SL.suelo + SL.techo) / 2 // 35
/** z del respaldo de cada fila de butacas. */
const SL_FILAS = Array.from({ length: 8 }, (_, i) => -160 - i * 290)
/** x del centro de cada butaca: tres a cada lado del pasillo. */
const SL_ASIENTOS = [-650, -500, -350, 350, 500, 650]
/** Butaca: respaldo (en z), cojín (de z a z + 150) y faldón (en z + 150); y del suelo hacia arriba. */
const BUTACA = { ancho: 136, faldon: 128, respaldoY: [110, 300], cojinY: 300, cojinFondo: 150, faldonY: [300, 430] } as const
/** Ancho de los planos que agrupan una fila entera (de la butaca de la izquierda a la de la derecha). */
const SL_FILA_ANCHO = (SL_ASIENTOS[SL_ASIENTOS.length - 1] + BUTACA.ancho / 2) * 2 // 1436
/** Filas en 3D (las más cercanas); las demás se dibujan en un único SVG plano. */
const SL_FILAS_3D = 2
/**
 * z del plano del SVG de las filas del fondo: justo detrás del respaldo de la última fila 3D (−450) y
 * delante del faldón de la primera fila del SVG (−590).
 */
const SL_FONDO_Z = -560
/** Pasajeros sentados en las filas del fondo: [x, índice de fila]. */
const SL_PASAJEROS_FONDO: [number, number][] = [
  [500, 3],
  [-500, 5],
  [650, 6],
]
/** z del centro de cada ventana (una por fila, a ambos lados). */
const SL_VENTANAS = Array.from({ length: 11 }, (_, i) => 250 - i * 290)
const VENT = { ancho: 200, arriba: -190, abajo: 150, radio: 60 }
/** La pasajera: butaca de pasillo de la primera fila, a la izquierda (las de detrás asoman la cabeza). */
const PASAJERA = { x: -350, z: SL_FILAS[0] + 70 }
/** Paisaje que se ve por las ventanas: un plano a cada lado, más allá del casco. */
const SL_EXT = { x: 1000, cerca: 560, fondo: -4200, alto: 1400 }
const SL_EXT_LARGO = SL_EXT.cerca - SL_EXT.fondo
const SL_EXT_CZ = (SL_EXT.cerca + SL_EXT.fondo) / 2
/** Periodo del dibujo del mar en movimiento (px del plano exterior). */
const PERIODO_MAR = 1000

const fDollySalon = rampa(SALON - 0.45, V0 + 0.25, cubicBezier(0.3, 0.1, 0.4, 1))
/** Cámara del salón: perspectiva y travelling (x, z) y giro en Y en función del avance u ∈ [0, 1]. */
const SL_PERSP = 1100 // .sl-camara
const salonCam = (u: number) => ({ x: -30 + 40 * u, z: 60 + 240 * u, ry: -1.2 + 2 * u })
/** Cámara nominal (mitad del travelling) con la que se proyectan las filas del fondo en su SVG. */
const SL_CAM_NOM = salonCam(0.5)
const fTarjetaS = tramos([[TARJETA, 0.7], [TARJETA + 0.25, 1.05], [TARJETA + 0.45, 1]], [easeOut, easeInOut])
const fTarjetaO = rampa(TARJETA, TARJETA + 0.3, easeOut)

/** Momento desde el que el salón está montado y pintado (con opacidad 0,001) antes de verse. */
const SALON_PRE = SALON - PRE

function Salon() {
  const reduce = useContext(Reducido)
  // Pre-pintado: desde SALON_PRE con opacidad 0,001 (pinta y rasteriza); se ve desde SALON − 0,15
  const o = useT((v) => Math.max(fSalonO(v), v >= SALON_PRE && v < SALON ? 0.001 : 0))
  const vis = useT((v) => (v >= SALON_PRE && v < V0 + 0.25 ? 'inherit' : 'hidden'))
  // Cámara: avanza despacio por el pasillo hacia la pasajera, con el balanceo del barco. Durante el
  // primer tramo del pre-pintado va a su pose final (la más cercana): así se rasteriza a la máxima
  // resolución y el travelling solo reduce.
  const mundo = useT((v) => {
    if (reduce) return 'translate3d(0px, 0px, 200px)'
    const c = salonCam(v < SALON_PRE + PRE_POSE ? 1 : fDollySalon(v))
    return `rotateZ(${ola(v) * 0.9}deg) translate3d(${c.x}px, ${ola(v, 0.9) * 7}px, ${c.z}px) rotateY(${c.ry}deg)`
  })
  // El mar pasa por las ventanas hacia popa (lejos de la cámara); el horizonte sube y baja con el
  // balanceo. Por lado, un degradado CSS estático (cielo y mar) y una franja de destellos también en CSS
  // (sin SVG): solo cambia su transform.
  const marIzq = useT((v) => (reduce ? 0 : mod(desplazamientoMar(v) * 4.2, PERIODO_MAR) - PERIODO_MAR))
  const marDer = useT((v) => (reduce ? 0 : -mod(desplazamientoMar(v) * 4.2, PERIODO_MAR)))
  const horizonte = useT((v) => (reduce ? 0 : ola(v, 0.4) * 22))

  return (
    <motion.div className="am-capa sl" style={{ opacity: o, visibility: vis, zIndex: 2 }}>
      <div className="m3-camara sl-camara">
        <motion.div className="m3-mundo" style={{ transform: mundo }}>
          <div className="m3-ancla">
            {/* Paisaje exterior (detrás de las paredes) */}
            {(['izq', 'der'] as const).map((lado) => (
              <Plano
                key={lado}
                w={SL_EXT_LARGO}
                h={SL_EXT.alto}
                className={`sl-exterior ${lado}`}
                tf={`translate3d(${lado === 'izq' ? -SL_EXT.x : SL_EXT.x}px, 0px, ${SL_EXT_CZ}px) rotateY(${lado === 'izq' ? 90 : -90}deg)`}
              >
                <motion.div className="sl-exterior-mar" style={{ y: horizonte }}>
                  <motion.div className="sl-olas" style={{ x: lado === 'izq' ? marIzq : marDer, width: SL_EXT_LARGO + PERIODO_MAR }} />
                </motion.div>
              </Plano>
            ))}

            {/* Caja del salón */}
            <Plano w={SL.mitad * 2} h={SL_LARGO} className="sl-techo" tf={`translate3d(0px, ${SL.techo}px, ${SL_CZ}px) rotateX(-90deg)`} />
            <Plano w={SL.mitad * 2} h={SL_LARGO} className="sl-suelo" tf={`translate3d(0px, ${SL.suelo}px, ${SL_CZ}px) rotateX(90deg)`}>
              <SueloSalon />
              {/* Manchas de sol (estáticas: ya no parpadean con el balanceo) */}
              <div className="am-llena sl-sol">
                <SolSuelo />
              </div>
            </Plano>
            <Plano w={SL_LARGO} h={SL_ALTO} tf={`translate3d(${-SL.mitad}px, ${SL_CY}px, ${SL_CZ}px) rotateY(90deg)`}>
              <ParedSalon lado="izq" />
            </Plano>
            <Plano w={SL_LARGO} h={SL_ALTO} tf={`translate3d(${SL.mitad}px, ${SL_CY}px, ${SL_CZ}px) rotateY(-90deg)`}>
              <ParedSalon lado="der" />
            </Plano>
            <Plano w={SL.mitad * 2} h={SL_ALTO} className="sl-fondo" tf={`translate3d(0px, ${SL_CY}px, ${SL.fondo}px)`}>
              <div className="sl-puerta">
                <i />
              </div>
              <div className="sl-letrero">
                <CafeIcono size={34} /> Cafetería · Recogida <b>FredOnBoard</b>
              </div>
            </Plano>
            {/* Bruma de profundidad: aclara lo más lejano */}
            <Plano w={SL.mitad * 2} h={SL_ALTO} className="sl-bruma" tf={`translate3d(0px, ${SL_CY}px, -1900px)`} />

            {/* Filas del fondo: un único plano con la perspectiva ya dibujada */}
            <Plano w={SL.mitad * 2} h={SL_ALTO} tf={`translate3d(0px, ${SL_CY}px, ${SL_FONDO_Z}px)`}>
              <ButacasFondo />
            </Plano>

            {/* Filas cercanas en 3D: cada fila son 3 planos (respaldos, cojines y faldones de las 6 butacas) */}
            {SL_FILAS.slice(0, SL_FILAS_3D).map((z) => (
              <Fragment key={z}>
                <Plano w={SL_FILA_ANCHO} h={BUTACA.respaldoY[1] - BUTACA.respaldoY[0]} className="sl-fila" tf={`translate3d(0px, ${(BUTACA.respaldoY[0] + BUTACA.respaldoY[1]) / 2}px, ${z}px)`}>
                  {SL_ASIENTOS.map((x) => (
                    <i key={x} className="sl-respaldo" style={{ left: x - BUTACA.ancho / 2 + SL_FILA_ANCHO / 2, width: BUTACA.ancho }}>
                      <b className="sl-funda" />
                    </i>
                  ))}
                </Plano>
                <Plano w={SL_FILA_ANCHO} h={BUTACA.cojinFondo} className="sl-fila" tf={`translate3d(0px, ${BUTACA.cojinY}px, ${z + BUTACA.cojinFondo / 2}px) rotateX(90deg)`}>
                  {SL_ASIENTOS.map((x) => (
                    <i key={x} className="sl-cojin" style={{ left: x - BUTACA.ancho / 2 + SL_FILA_ANCHO / 2, width: BUTACA.ancho }} />
                  ))}
                </Plano>
                <Plano w={SL_FILA_ANCHO} h={BUTACA.faldonY[1] - BUTACA.faldonY[0]} className="sl-fila" tf={`translate3d(0px, ${(BUTACA.faldonY[0] + BUTACA.faldonY[1]) / 2}px, ${z + BUTACA.cojinFondo}px)`}>
                  {SL_ASIENTOS.map((x) => (
                    <i key={x} className="sl-faldon" style={{ left: x - BUTACA.faldon / 2 + SL_FILA_ANCHO / 2, width: BUTACA.faldon }} />
                  ))}
                </Plano>
              </Fragment>
            ))}

            {/* La pasajera: silueta sencilla, sin cara ni manos */}
            <Plano w={160} h={240} tf={`translate3d(${PASAJERA.x}px, 180px, ${PASAJERA.z}px)`}>
              <Pasajero movil />
            </Plano>

            {/* Tarjeta del pedido flotando sobre la pasajera */}
            <Plano w={420} h={190} tf={`translate3d(${PASAJERA.x}px, -190px, ${PASAJERA.z + 10}px)`}>
              <TarjetaPedido />
            </Plano>
          </div>
        </motion.div>
      </div>
      <div className="am-capa sl-luz" />
    </motion.div>
  )
}

/** Tarjeta «En preparación» (la misma información que la pantalla del móvil). */
function TarjetaPedido() {
  const reduce = useContext(Reducido)
  // Antes de aparecer queda a escala 1 y opacidad 0,001: se pinta durante el pre-pintado del salón
  // (así su resolución queda fijada a escala 1 y el «pop» de entrada solo reduce)
  const o = useT((v) => Math.max(0.001, fTarjetaO(v)))
  const sc = useT((v) => (reduce || v < TARJETA ? 1 : fTarjetaS(v)))
  const y = useT((v) => (reduce ? 0 : Math.sin(v * 1.3) * 6))
  const prog = useT((v) => 0.2 + 0.5 * rampa(TARJETA + 0.3, V0 - 0.3, lineal)(v))
  return (
    <motion.div className="sl-tarjeta" style={{ opacity: o, scale: sc, y }}>
      <div className="sl-tarjeta-cab">
        <CafeIcono size={50} />
        <div>
          <small>Pedido B-27</small>
          <b>En preparación</b>
          <span>Sigue en tu asiento: te avisamos</span>
        </div>
      </div>
      <div className="ap-progreso">
        <motion.i style={{ scaleX: prog }} />
      </div>
      <i className="sl-tarjeta-pico" />
    </motion.div>
  )
}

/** Silueta de pasajera sentada (cabeza, moño y torso). Con `movil`, el brillo de la pantalla en el regazo. */
function Pasajero({ movil = false }: { movil?: boolean }) {
  const uid = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 160 240" width="160" height="240" className="sl-pasajero">
      <defs>
        <linearGradient id={`${uid}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a3a73" />
          <stop offset="1" stopColor="#0b2150" />
        </linearGradient>
        <radialGradient id={`${uid}g`} cx="80" cy="176" r="62" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#bcd6ff" stopOpacity=".55" />
          <stop offset="1" stopColor="#bcd6ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <SiluetaPasajero relleno={`url(#${uid}c)`} />
      {movil && (
        <>
          <ellipse cx="80" cy="176" rx="62" ry="54" fill={`url(#${uid}g)`} />
          <rect x="66" y="168" width="28" height="46" rx="6" fill="#dbe8ff" transform="rotate(-8 80 191)" />
          <rect x="70" y="174" width="20" height="8" rx="2" fill={AMARILLO} transform="rotate(-8 80 191)" />
        </>
      )}
    </svg>
  )
}

/** Silueta (cabeza, moño y torso) en coordenadas de 160×240, con el contorno iluminado por la ventana. */
function SiluetaPasajero({ relleno }: { relleno: string }) {
  return (
    <>
      <circle cx="98" cy="10" r="12" fill={relleno} />
      <ellipse cx="80" cy="38" rx="27" ry="33" fill={relleno} />
      <rect x="70" y="64" width="20" height="26" fill={relleno} />
      <path d="M14 240 C14 160 20 118 44 102 C56 94 68 90 80 90 C92 90 104 94 116 102 C140 118 146 160 146 240 Z" fill={relleno} />
      <path d="M54 34 C54 16 64 6 80 5 M44 102 C26 114 19 150 16 200" fill="none" stroke="#ffd98a" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
    </>
  )
}

/** Rectángulo con radios distintos arriba y abajo (en sentido horario). */
function rrect2(x: number, y: number, w: number, h: number, ra: number, rb: number) {
  return `M${x + ra} ${y} H${x + w - ra} Q${x + w} ${y} ${x + w} ${y + ra} V${y + h - rb} Q${x + w} ${y + h} ${x + w - rb} ${y + h} H${x + rb} Q${x} ${y + h} ${x} ${y + h - rb} V${y + ra} Q${x} ${y} ${x + ra} ${y} Z`
}
const f1 = (n: number) => Math.round(n * 10) / 10

/**
 * Filas del fondo del salón en un único SVG plano (perspectiva falsa). Se dibuja sobre un plano en
 * z = SL_FONDO_Z, proyectando cada punto (x, y, z) desde la cámara nominal del travelling para que
 * caiga donde lo vería la cámara: x' = (x + cx)·k − cx, y' = y·k, con k = (p − Zplano − cz)/(p − z − cz).
 * Así todas las filas son regulares y convergen al punto de fuga, igual que las dos filas 3D.
 * Orden de pintado: de la fila más lejana a la más cercana; en cada fila, respaldos, cojines,
 * pasajeros y faldones. La bruma se aplica por fila (sube con la distancia).
 */
function ButacasFondo() {
  const uid = useId().replace(/:/g, '')
  const filas = useMemo(() => {
    const { x: cx, z: cz } = SL_CAM_NOM
    const k = (z: number) => (SL_PERSP - SL_FONDO_Z - cz) / (SL_PERSP - z - cz)
    const px = (x: number, z: number) => f1((x + cx) * k(z) - cx)
    const py = (y: number, z: number) => f1(y * k(z))
    const [rY0, rY1] = BUTACA.respaldoY
    const [fY0, fY1] = BUTACA.faldonY
    const a = BUTACA.ancho / 2
    const af = BUTACA.faldon / 2
    const zf = (z: number) => z + BUTACA.cojinFondo
    return SL_FILAS.slice(SL_FILAS_3D)
      .map((z, i) => {
        const fila = i + SL_FILAS_3D
        const kz = k(z)
        const respaldos = SL_ASIENTOS.map((x) => rrect2(px(x - a, z), py(rY0, z), f1(BUTACA.ancho * kz), f1((rY1 - rY0) * kz), f1(30 * kz), f1(12 * kz)))
        const fundas = SL_ASIENTOS.map((x) => rrect2(px(x - a + 10, z), py(rY0 + 8, z), f1((BUTACA.ancho - 20) * kz), f1(52 * kz), f1(20 * kz), f1(6 * kz)))
        const filetes = SL_ASIENTOS.map((x) => `M${px(x - a + 10, z)} ${py(rY0 + 56, z)} H${px(x + a - 10, z)} V${py(rY0 + 60, z)} H${px(x - a + 10, z)} Z`)
        const cojines = SL_ASIENTOS.map(
          (x) =>
            `M${px(x - a, z)} ${py(BUTACA.cojinY, z)} L${px(x + a, z)} ${py(BUTACA.cojinY, z)} L${px(x + a, zf(z))} ${py(BUTACA.cojinY, zf(z))} L${px(x - a, zf(z))} ${py(BUTACA.cojinY, zf(z))} Z`,
        )
        const kf = k(zf(z))
        const faldones = SL_ASIENTOS.map((x) => rrect2(px(x - af, zf(z)), py(fY0, zf(z)), f1(BUTACA.faldon * kf), f1((fY1 - fY0) * kf), 0, f1(8 * kf)))
        const pasajeros = SL_PASAJEROS_FONDO.filter(([, f]) => f === fila).map(([x]) => {
          const zp = z + 70
          return { x: px(x - 80, zp), y: py(60, zp), k: f1(k(zp) * 1000) / 1000 }
        })
        // Bruma: aumenta con la distancia; lo que queda tras el plano de bruma 3D (z ≤ −1900) se aclara más
        const lejos = Math.min(1, Math.max(0, (-z - 700) / 1500)) * 0.28
        const bruma = 1 - (1 - lejos) * (z <= -1900 ? 0.76 : 1)
        return {
          z,
          respaldos: respaldos.join(' '),
          fundas: fundas.join(' '),
          filetes: filetes.join(' '),
          cojines: cojines.join(' '),
          faldones: faldones.join(' '),
          pasajeros,
          bruma: f1(bruma * 100) / 100,
        }
      })
      .reverse()
  }, [])
  return (
    <svg width={SL.mitad * 2} height={SL_ALTO} viewBox={`${-SL.mitad} ${SL.techo} ${SL.mitad * 2} ${SL_ALTO}`} className="sl-fondo-filas">
      <defs>
        <linearGradient id={`${uid}r`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c66bf" />
          <stop offset=".45" stopColor="#1f4f9a" />
          <stop offset="1" stopColor="#163d7c" />
        </linearGradient>
        <linearGradient id={`${uid}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7f9fc" />
          <stop offset="1" stopColor="#dbe3ef" />
        </linearGradient>
        <linearGradient id={`${uid}c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#163a78" />
          <stop offset="1" stopColor="#2b62b6" />
        </linearGradient>
        <linearGradient id={`${uid}d`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#123272" />
          <stop offset="1" stopColor="#081d45" />
        </linearGradient>
        <linearGradient id={`${uid}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a3a73" />
          <stop offset="1" stopColor="#0b2150" />
        </linearGradient>
      </defs>
      {filas.map((f) => (
        <g key={f.z}>
          <path d={f.respaldos} fill={`url(#${uid}r)`} />
          <path d={f.fundas} fill={`url(#${uid}f)`} />
          <path d={f.filetes} fill={AMARILLO} />
          <path d={f.cojines} fill={`url(#${uid}c)`} />
          {f.pasajeros.map((p, i) => (
            <g key={i} transform={`translate(${p.x} ${p.y}) scale(${p.k})`} opacity={f1(0.85 * (1 - f.bruma * 0.6) * 100) / 100}>
              <SiluetaPasajero relleno={`url(#${uid}p)`} />
            </g>
          ))}
          <path d={f.faldones} fill={`url(#${uid}d)`} />
          {f.bruma > 0.005 && <path d={`${f.respaldos} ${f.fundas} ${f.cojines} ${f.faldones}`} fill="#d6e2f2" opacity={f.bruma} />}
        </g>
      ))}
    </svg>
  )
}

/** Pared lateral del salón con las ventanas recortadas (evenodd), zócalo azul y filete amarillo. */
function ParedSalon({ lado }: { lado: 'izq' | 'der' }) {
  const uid = useId().replace(/:/g, '')
  const W = SL_LARGO
  const H = SL_ALTO
  // En la pared izquierda el borde izquierdo del plano es el extremo cercano; en la derecha, el lejano
  const xs = SL_VENTANAS.map((z) => (lado === 'izq' ? SL.cerca - z : z - SL.fondo))
  const y0 = VENT.arriba - SL.techo
  const alto = VENT.abajo - VENT.arriba
  const huecos = xs.map((x) => rrect(x - VENT.ancho / 2, y0, VENT.ancho, alto, VENT.radio)).join(' ')
  const pared = `M0 0 H${W} V${H} H0 Z ${huecos}`
  const zocalo = 200 - SL.techo
  const cerca = lado === 'izq' ? 0 : 1
  const soleada = lado === 'izq'
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="sl-pared">
      <defs>
        <linearGradient id={`${uid}p`} x1={cerca} y1="0" x2={1 - cerca} y2="0">
          <stop offset="0" stopColor={soleada ? '#f3f1ea' : '#e3e9f2'} />
          <stop offset="1" stopColor="#aebfd8" />
        </linearGradient>
        <linearGradient id={`${uid}v`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".12" />
          <stop offset=".25" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".08" />
        </linearGradient>
      </defs>
      <path d={pared} fill={`url(#${uid}p)`} fillRule="evenodd" />
      <path d={pared} fill={`url(#${uid}v)`} fillRule="evenodd" />
      <rect x="0" y={zocalo} width={W} height={H - zocalo} fill="#173b78" />
      <rect x="0" y={zocalo - 12} width={W} height="6" fill={AMARILLO} />
      {xs.map((x, i) => (
        <g key={i}>
          <path d={rrect(x - VENT.ancho / 2, y0, VENT.ancho, alto, VENT.radio)} fill="none" stroke="#c9d3e3" strokeWidth="14" />
          <path
            d={rrect(x - VENT.ancho / 2 + 7, y0 + 7, VENT.ancho - 14, alto - 14, VENT.radio - 7)}
            fill="none"
            stroke={soleada ? '#fff3d0' : '#8a9bb8'}
            strokeOpacity={soleada ? 0.8 : 0.6}
            strokeWidth="3"
          />
        </g>
      ))}
    </svg>
  )
}

/** Moqueta azul con la alfombra del pasillo. */
function SueloSalon() {
  return (
    <div className="sl-moqueta">
      <i className="sl-pasillo" />
    </div>
  )
}

/** Manchas de sol de las ventanas de la izquierda sobre la moqueta (entran hacia la cámara). */
function SolSuelo() {
  // El borde superior del plano del suelo es el extremo lejano: y local = z − fondo
  const ys = SL_VENTANAS.map((z) => z - SL.fondo)
  return (
    <svg width={SL.mitad * 2} height={SL_LARGO} viewBox={`0 0 ${SL.mitad * 2} ${SL_LARGO}`} className="am-llena">
      {ys.map((y, i) => (
        <polygon key={i} points={`0,${y - 95} 0,${y + 95} 560,${y + 290} 560,${y + 110}`} fill="#ffd690" opacity=".2" />
      ))}
    </svg>
  )
}

/* ═════════════════════════ Interior 2: la cafetería (recogida) ═════════════════════════ */

// Mundo de la cafetería: barra delante (frente en z = 0), barra trasera con la máquina de café y
// pared del fondo con la pantalla de pedidos. El ojo está a ~1,2 m sobre la encimera.
const BR = { encimera: 330, suelo: 640, techo: -650, fondo: -1100, encFondo: -400, trasera: -900 }
const BR_VITRINA = { x: 575, z: -210, ancho: 490, fondo: 240, alto: 230 }
const BR_LECTOR = { x: -230, z: -80 }
const BR_BANDEJA_X = 130

const fDollyBarra = rampa(BARRA - 0.45, C0 + 1.6, cubicBezier(0.3, 0.1, 0.4, 1))
const fB27S = tramos([[B27, 0.6], [B27 + 0.2, 1.08], [B27 + 0.38, 1]], [easeOut, easeInOut])
const fB27O = rampa(B27, B27 + 0.12)
const fRayoO = ventana(ESCANEO, ENTREGADO + 0.05, 0.12, 0.2)
const fLedOk = ventana(ENTREGADO, ENTREGADO + 1.2, 0.05, 0.6)

/** Momento desde el que la cafetería está montada y pintada (con opacidad 0,001) antes de verse. */
const BARRA_PRE = BARRA - PRE
/** Primer tramo del pre-pintado: cámara, bandeja y móvil en su pose final (máxima resolución). */
const prePoseBarra = (v: number) => v >= BARRA_PRE && v < BARRA_PRE + PRE_POSE

function Barra() {
  const reduce = useContext(Reducido)
  const o = useT((v) => Math.max(fBarraO(v), v >= BARRA_PRE ? 0.001 : 0))
  const vis = useT((v) => (v >= BARRA_PRE ? 'inherit' : 'hidden'))
  const mundo = useT((v) => {
    if (reduce) return 'translate3d(0px, 0px, 100px)'
    const u = prePoseBarra(v) ? 1 : fDollyBarra(v)
    return `rotateZ(${ola(v) * 0.45}deg) translate3d(${30 - 60 * u}px, ${ola(v, 0.9) * 4}px, ${200 * u}px)`
  })
  const bandeja = useT(
    (v) =>
      `translate3d(${BR_BANDEJA_X}px, ${BR.encimera}px, ${reduce ? (v >= BANDEJA ? BANDEJA_Z[1] : BANDEJA_Z[0]) : prePoseBarra(v) ? BANDEJA_Z[1] : fBandejaZ(v)}px)`,
  )
  const rayo = useT(fRayoO)
  const uid = useId().replace(/:/g, '')
  const led = useT(fLedOk)
  const ojo = useT((v) => (reduce ? 0 : ola(v, 0.4) * 8))

  return (
    <motion.div className="am-capa br" style={{ opacity: o, visibility: vis, zIndex: 2 }}>
      <div className="m3-camara br-camara">
        <motion.div className="m3-mundo" style={{ transform: mundo }}>
          <div className="m3-ancla">
            {/* Pared del fondo: pantalla de pedidos, ojos de buey y balda con tazas */}
            <Plano w={4000} h={BR.suelo - BR.techo} className="br-pared" tf={`translate3d(0px, ${(BR.suelo + BR.techo) / 2}px, ${BR.fondo}px)`}>
              <div className="br-balda" style={{ left: 2000 - 1500, top: -40 - BR.techo }}>
                {Array.from({ length: 8 }, (_, i) => (
                  <i key={i} />
                ))}
              </div>
              {[1050, 1450].map((x) => (
                <div key={x} className="br-ojo" style={{ left: 2000 + x - 80, top: -170 - BR.techo - 80 }}>
                  <motion.i style={{ y: ojo }} />
                </div>
              ))}
              <div className="br-pantalla" style={{ left: 2000 - 380, top: -470 - BR.techo }}>
                <PantallaPedidos />
              </div>
            </Plano>
            <Plano w={4000} h={1400} className="br-techo" tf={`translate3d(0px, ${BR.techo}px, -400px) rotateX(-90deg)`} />

            {/* Barra trasera y máquina de café */}
            <Plano w={3800} h={BR.trasera - BR.fondo} className="br-trasera-top" tf={`translate3d(0px, ${BR.encimera}px, ${(BR.trasera + BR.fondo) / 2}px) rotateX(90deg)`} />
            <Plano w={3800} h={BR.suelo - BR.encimera} className="br-trasera" tf={`translate3d(0px, ${(BR.suelo + BR.encimera) / 2}px, ${BR.trasera}px)`} />
            <Plano w={620} h={400} tf={`translate3d(150px, ${BR.encimera - 200}px, -990px)`}>
              <MaquinaCafe />
            </Plano>
            <Plano w={160} h={240} tf={`translate3d(-90px, 60px, -980px)`}>
              <Vapor />
            </Plano>

            {/* Letrero colgante de recogida */}
            <Plano w={580} h={110} className="br-letrero" tf="translate3d(-230px, -505px, -520px)">
              <span>Recogida</span>
              <b>
                Fred<em>OnBoard</em>
              </b>
            </Plano>

            {/* Barra principal */}
            <Plano w={3600} h={-BR.encFondo} className="br-encimera" tf={`translate3d(0px, ${BR.encimera}px, ${BR.encFondo / 2}px) rotateX(90deg)`} />
            <Plano w={3600} h={BR.suelo - BR.encimera} className="br-frente" tf={`translate3d(0px, ${(BR.suelo + BR.encimera) / 2}px, 0px)`} />
            {/* (sin marca en el frente: con el travelling quedaba medio tapada y asomaba un «Fr»; la marca ya va en el letrero colgante) */}

            {/* Vitrina con bocadillos */}
            <div className="g3" style={{ transform: `translate3d(${BR_VITRINA.x}px, 0px, ${BR_VITRINA.z}px)` }}>
              <Plano w={BR_VITRINA.ancho} h={BR_VITRINA.alto} className="br-vitrina-fondo" tf={`translate3d(0px, ${BR.encimera - BR_VITRINA.alto / 2}px, ${-BR_VITRINA.fondo / 2}px)`} />
              {/* Una fila de bocadillos = un plano (misma z para los tres) */}
              <Plano w={BR_VITRINA.ancho} h={130 * BOC_PROP} tf={`translate3d(0px, ${BR.encimera - 3 - (130 * BOC_PROP) / 2}px, -40px)`}>
                <FilaBocadillos xs={[-150, 0, 150]} size={130} />
              </Plano>
              <Plano w={BR_VITRINA.ancho} h={BR_VITRINA.fondo} className="br-vitrina-balda" tf={`translate3d(0px, ${BR.encimera - 118}px, 0px) rotateX(90deg)`} />
              <Plano w={BR_VITRINA.ancho} h={110 * BOC_PROP} tf={`translate3d(0px, ${BR.encimera - 121 - (110 * BOC_PROP) / 2}px, 20px)`}>
                <FilaBocadillos xs={[-110, 40, 190]} size={110} />
              </Plano>
              <Plano w={BR_VITRINA.fondo} h={BR_VITRINA.alto} className="br-cristal lado" tf={`translate3d(${-BR_VITRINA.ancho / 2}px, ${BR.encimera - BR_VITRINA.alto / 2}px, 0px) rotateY(90deg)`} />
              <Plano w={BR_VITRINA.ancho} h={BR_VITRINA.fondo} className="br-cristal techo" tf={`translate3d(0px, ${BR.encimera - BR_VITRINA.alto}px, 0px) rotateX(90deg)`} />
              <Plano w={BR_VITRINA.ancho} h={BR_VITRINA.alto} className="br-cristal" tf={`translate3d(0px, ${BR.encimera - BR_VITRINA.alto / 2}px, ${BR_VITRINA.fondo / 2}px)`}>
                <span className="br-precio">Bocadillos · 4,50 €</span>
              </Plano>
            </div>

            {/* Lector de QR */}
            <Plano w={130} h={170} tf={`translate3d(${BR_LECTOR.x}px, ${BR.encimera - 85}px, ${BR_LECTOR.z}px)`}>
              <Lector led={led} />
            </Plano>

            {/* Bandeja con el café y el bocadillo (se desliza al frente al entregar) */}
            <motion.div className="g3" style={{ transform: bandeja }}>
              <Plano w={340} h={220} className="br-bandeja" tf="translate3d(0px, -3px, 0px) rotateX(90deg)" />
              <Plano w={74} h={34} className="br-ticket" tf="translate3d(-120px, -20px, -70px)">
                B-27
              </Plano>
              <Plano w={110} h={128} tf="translate3d(-70px, -67px, 10px)">
                <TazaCafe />
              </Plano>
              <Plano w={150} h={150 * BOC_PROP} tf={`translate3d(75px, ${-3 - (150 * BOC_PROP) / 2}px, 40px)`}>
                <BocadilloIcono size={150} />
              </Plano>
            </motion.div>
          </div>
        </motion.div>
      </div>
      <div className="am-capa br-luz" />
      {/* Haz del lector hacia el QR del móvil */}
      <motion.svg className="am-capa br-rayo" viewBox="0 0 1920 1080" style={{ opacity: rayo }}>
        <defs>
          <linearGradient id={`${uid}r`} x1="700" y1="738" x2="552" y2="520" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffcc00" stopOpacity=".75" />
            <stop offset="1" stopColor="#ffcc00" stopOpacity=".08" />
          </linearGradient>
        </defs>
        <polygon points="700,738 548,440 558,600" fill={`url(#${uid}r)`} />
      </motion.svg>
      <MovilBarra />
    </motion.div>
  )
}

/** Pantalla de la cafetería: en preparación y listos, con «B-27» que se enciende. */
function PantallaPedidos() {
  const reduce = useContext(Reducido)
  const s = useT((v) => (reduce ? 1 : fB27S(v)))
  const o = useT(fB27O)
  const brillo = useT((v) => (v < B27 || reduce ? 0 : v < ENTREGADO ? 0.55 + 0.45 * Math.abs(Math.sin((v - B27) * 3)) : 0.35))
  const ok = useT(rampa(ENTREGADO, ENTREGADO + 0.2))
  return (
    <div className="br-pedidos">
      <div className="br-pedidos-cab">
        <b>
          Fred<em>OnBoard</em>
        </b>
        <span>Pedidos</span>
      </div>
      <div className="br-pedidos-cols">
        <div>
          <small>En preparación</small>
          <span>B-28</span>
          <span>B-29</span>
        </div>
        <div>
          <small>Listos</small>
          <motion.div className="br-b27" style={{ scale: s, opacity: o }}>
            <motion.i style={{ opacity: brillo }} />
            B-27
            <motion.em style={{ opacity: ok }}>✓</motion.em>
          </motion.div>
        </div>
      </div>
    </div>
  )
}

/** Máquina de café de dos grupos (cromada, con frontal azul de la marca). */
function MaquinaCafe() {
  const uid = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 620 400" width="620" height="400" className="br-maquina">
      <defs>
        <linearGradient id={`${uid}m`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2f5fa" />
          <stop offset=".45" stopColor="#c3ccda" />
          <stop offset="1" stopColor="#8796ad" />
        </linearGradient>
        <linearGradient id={`${uid}h`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".7" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* tazas calentándose encima */}
      {[150, 220, 290, 360, 430].map((x) => (
        <g key={x}>
          <path d={`M${x} 14 h40 l-4 26 h-32 Z`} fill="#fff" stroke="#c8d2e2" strokeWidth="2" />
          <rect x={x - 2} y="10" width="44" height="6" rx="3" fill={NAVY} />
        </g>
      ))}
      <rect x="20" y="40" width="580" height="250" rx="26" fill={`url(#${uid}m)`} />
      <rect x="40" y="46" width="540" height="10" rx="5" fill={`url(#${uid}h)`} />
      {/* frontal de la marca */}
      <rect x="50" y="70" width="520" height="70" rx="14" fill={NAVY} />
      <text x="310" y="114" fontSize="30" fontWeight="800" fill="#fff" textAnchor="middle" letterSpacing="-0.5">
        Fred<tspan fill={AMARILLO}>OnBoard</tspan>
      </text>
      <rect x="78" y="92" width="48" height="24" rx="5" fill="#2a1b05" />
      <rect x="84" y="98" width="36" height="12" rx="3" fill={AMARILLO} opacity=".85" />
      <rect x="494" y="92" width="48" height="24" rx="5" fill="#2a1b05" />
      <rect x="500" y="98" width="36" height="12" rx="3" fill={AMARILLO} opacity=".85" />
      {/* grupos y portafiltros */}
      {[230, 410].map((x) => (
        <g key={x}>
          <path d={`M${x - 46} 150 h92 l-12 34 h-68 Z`} fill="#5d6c86" />
          <rect x={x - 38} y="184" width="76" height="16" rx="6" fill="#2b3447" />
          <rect x={x + 30} y="186" width="74" height="12" rx="6" fill="#0d1424" />
        </g>
      ))}
      {/* lanza de vapor */}
      <path d="M86 150 V230 Q86 246 72 252" fill="none" stroke="#9aa8bf" strokeWidth="8" strokeLinecap="round" />
      <circle cx="86" cy="150" r="10" fill="#5d6c86" />
      {/* jarra de leche bajo la lanza */}
      <path d="M48 252 h44 l-4 46 h-36 Z" fill="#dfe5ee" stroke="#9aa8bf" strokeWidth="2" />
      {/* bandeja de goteo y taza bajo el grupo izquierdo */}
      <rect x="40" y="296" width="540" height="22" rx="6" fill="#3a465c" />
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={i} x={56 + i * 20} y="300" width="10" height="14" rx="2" fill="#25304a" />
      ))}
      <path d="M210 252 h40 l-4 42 h-32 Z" fill="#fff" stroke="#c8d2e2" strokeWidth="2" />
      <rect x="30" y="318" width="560" height="82" rx="10" fill="#0e2a5c" />
      <rect x="30" y="318" width="560" height="6" fill={AMARILLO} />
    </svg>
  )
}

/** Vapor de la lanza: bocanadas que suben y se deshacen (más intensas mientras espuma la leche). */
function Vapor() {
  const reduce = useContext(Reducido)
  return (
    <div className="br-vapor">
      {[0, 1, 2, 3, 4].map((j) => (
        <Bocanada key={j} j={j} reduce={reduce} />
      ))}
    </div>
  )
}

const fVaporFuerte = ventana(VAPOR, VAPOR + 2.1, 0.2, 0.5)

/** Escala final de las bocanadas (su tamaño en CSS ya es ese: 70 px × 1,95). */
const VAPOR_FIN = 1.95

function Bocanada({ j, reduce }: { j: number; reduce: boolean }) {
  const fase = (v: number) => mod((v - VAPOR) / 1.1 + j / 5, 1)
  const y = useT((v) => -fase(v) * 190)
  const x = useT((v) => Math.sin(fase(v) * 5 + j) * 14)
  // La bocanada se dibuja a su tamaño final (×VAPOR_FIN, en CSS) y crece hasta 1
  const scale = useT((v) => (0.45 + fase(v) * 1.5) / VAPOR_FIN)
  const opacity = useT((v) => (reduce ? 0 : (0.12 + 0.88 * fVaporFuerte(v)) * Math.sin(Math.PI * fase(v)) * 0.6))
  return <motion.i style={{ x, y, scale, opacity }} />
}

/** Lector de QR de sobremesa, con el cabezal girado hacia el cliente y un LED que se pone verde. */
function Lector({ led }: { led: MotionValue<number> }) {
  return (
    <div className="br-lector">
      <svg viewBox="0 0 130 170" width="130" height="170">
        <ellipse cx="70" cy="160" rx="52" ry="9" fill="#0b1630" opacity=".35" />
        <rect x="26" y="140" width="88" height="22" rx="10" fill="#1b2438" />
        <rect x="58" y="70" width="22" height="74" rx="8" fill="#2b3447" />
        <path d="M14 34 Q14 18 32 16 L104 10 Q120 10 120 26 L120 66 Q120 80 104 80 L32 82 Q14 82 14 66 Z" fill="#1b2438" />
        <path d="M18 30 Q18 22 28 22 L44 22 L44 74 L28 74 Q18 74 18 66 Z" fill="#3c6fb8" opacity=".85" />
        <circle cx="98" cy="30" r="5" fill="#5a6782" />
      </svg>
      <motion.i style={{ opacity: led }} />
    </div>
  )
}

/** Taza de café con leche sobre su plato (de frente). */
function TazaCafe() {
  return (
    <svg viewBox="0 0 110 128" width="110" height="128">
      <path d="M38 22 q-6-8 0-16 M55 22 q-6-8 0-16 M72 22 q-6-8 0-16" stroke="#d7e2f3" strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="55" cy="118" rx="52" ry="9" fill="#e9eef6" stroke="#c3ccda" strokeWidth="2" />
      <path d="M86 58 q20 0 18 20 q-2 18 -22 16" fill="none" stroke="#fff" strokeWidth="8" />
      <path d="M18 34 H92 L86 108 Q84 116 74 116 H36 Q26 116 24 108 Z" fill="#fff" stroke="#c3ccda" strokeWidth="2" />
      <ellipse cx="55" cy="35" rx="37" ry="7" fill="#c89b6d" />
      <rect x="20" y="62" width="70" height="12" fill={NAVY} />
      <rect x="20" y="74" width="70" height="3" fill={AMARILLO} />
    </svg>
  )
}

/** Móvil en primer plano con el QR, delante de la barra. */
function MovilBarra() {
  const reduce = useContext(Reducido)
  const pose = useT((v) => {
    if (reduce) return 'translate3d(-470px, 40px, 0px) rotateX(6deg) rotateY(24deg) rotateZ(-3deg) scale(0.6)'
    // Antes de subir a cuadro se pre-pinta (opacidad 0,001) ya en su sitio, para que no se rasterice
    // de golpe al aparecer
    if (v < BARRA + 0.85) return 'translate3d(-470px, 40px, 0px) rotateX(6deg) rotateY(24deg) rotateZ(-3deg) scale(0.6)'
    const flota = rampa(BARRA + 1.6, BARRA + 2.4)(v) * (1 - rampa(C0, C0 + 0.4)(v))
    const y = fRY(v) + flota * Math.sin(v * 1.25) * 8
    const rx = fRRX(v) + flota * Math.sin(v * 0.9) * 1.2
    const ry = fRRY(v) + flota * Math.sin(v * 0.7 + 1) * 1.5
    return `translate3d(${fRX(v)}px, ${y}px, ${fRZ(v)}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${fRRZ(v)}deg) scale(${fRSC(v)})`
  })
  const reflejo = useT((v) => (reduce ? -150 : -fRRY(v) * 7 - fRRZ(v) * 6))
  const opacidad = useT((v) =>
    Math.max(v < BARRA + 0.9 ? 0.001 : 0, reduce ? rampa(BARRA + 0.9, BARRA + 1.3)(v) * (1 - rampa(C0, C0 + 0.8)(v)) : fMovilRO(v)),
  )
  return (
    <motion.div className="am-capa m3-camara-mar" style={{ opacity: opacidad }}>
      <div className="m3-ancla">
        <Movil3D pose={pose} reflejo={reflejo}>
          <div className="m3-scr ap">
            <PantallaQr />
          </div>
        </Movil3D>
      </div>
    </motion.div>
  )
}

/* ═════════════════════════ Cierre ═════════════════════════ */

/** El cierre se monta en «recoge» y se pre-pinta (opacidad 0,001, marca en su pose final) desde aquí. */
const CIERRE_PRE = C0 - 1.6
/** La marca entra en 3D en [C0 + 1,3, C0 + 2,6]. */
const MARCA: [number, number] = [C0 + 1.3, C0 + 2.6]

function Cierre() {
  const reduce = useContext(Reducido)
  // Pre-pintado: todo el cierre con opacidad 0,001 hasta C0 + 0,3, con el fondo y la marca ya en su
  // estado final (así se rasterizan a escala 1 antes de verse)
  const pre = (v: number) => v < C0 + 0.3
  const capaO = useT((v) => (pre(v) ? 0.001 : 1))
  const vis = useT((v) => (v >= CIERRE_PRE ? 'inherit' : 'hidden'))
  const fondo = useT((v) => (pre(v) ? 1 : rampa(C0 + 0.3, C0 + 1.4)(v)))
  const marca = useT((v) => {
    if (reduce || pre(v) || v >= MARCA[1]) return 'none'
    const u = rampa(MARCA[0], MARCA[1], cubicBezier(0.2, 0.7, 0.2, 1))(v)
    return `translateZ(${-500 * (1 - u)}px) rotateX(${38 * (1 - u)}deg) rotateY(${-20 * (1 - u)}deg)`
  })
  // Nunca 0 del todo antes de entrar (una capa a opacidad 0 puede soltar su rasterizado)
  const marcaO = useT((v) => (pre(v) ? 1 : Math.max(0.001, rampa(MARCA[0], MARCA[0] + 0.6)(v))))
  // `will-change` solo mientras se anima; al terminar se quita y la marca se repinta nítida a escala 1
  const marcaWC = useT((v) => (v < MARCA[1] + 0.05 ? 'transform, opacity' : 'auto'))
  const subrayado = useT((v) => (pre(v) ? 1 : rampa(C0 + 2.0, C0 + 2.6, easeOut)(v)))
  return (
    <motion.div className="am-capa m3-cierre" style={{ zIndex: 4, visibility: vis, opacity: capaO }}>
      <motion.div className="am-capa m3-cierre-fondo" style={{ opacity: fondo }} />
      <div className="m3-cierre-contenido">
        <div className="m3-cierre-3d">
          <motion.div className="m3-cierre-marca" style={{ transform: marca, opacity: marcaO, willChange: marcaWC }}>
            Fred<span>OnBoard</span>
            <motion.i style={{ scaleX: subrayado }} />
          </motion.div>
        </div>
        <Ap a={C0 + 2.1} dur={0.7} dy={24} className="m3-cierre-claim">
          Pide sin levantarte. <em>Recoge sin colas.</em>
        </Ap>
        <Ap a={C0 + 2.8} dur={0.7} dy={24} className="m3-cierre-logos">
          <span className="m3-logo-caja">
            <ImgCampana src={logo('fred-olsen-express.png')} alt="Fred. Olsen Express" className="texto" respaldo="Fred. Olsen Express" />
          </span>
          <ImgCampana className="m3-logo-tc texto" src={logo('talento-canario-blanco.png')} alt="Talento Canario" respaldo="Talento Canario" />
        </Ap>
      </div>
    </motion.div>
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

/** Proporción alto/ancho del bocadillo (barra de pan alargada, vista de lado). */
const BOC_PROP = 50 / 120

/**
 * Bocadillo de verdad, de lado: barra de pan alargada (corteza con los cortes del horno) abierta
 * por la mitad, con lechuga, jamón y queso asomando por el lateral y por las puntas.
 */
function BocadilloIcono({ size = 56 }: { size?: number }) {
  return (
    <svg viewBox="0 0 120 50" width={size} height={size * BOC_PROP}>
      {/* media barra de abajo */}
      <path d="M9 31 H111 Q117 31 116 37 Q114 45 103 45 H17 Q6 45 4 37 Q3 31 9 31 Z" fill="#d99a52" stroke={NAVY} strokeWidth="2.5" strokeLinejoin="round" />
      {/* relleno asomando: lechuga ondulada, jamón que cuelga y queso en picos */}
      <path d="M5 31 q4 -5 8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 t8 0 v3 H5 Z" fill="#7cc46b" />
      <path d="M7 27 H113 Q116 30 112 33 Q100 36 94 33 Q84 37 74 33 Q62 37 52 33 Q40 37 30 33 Q20 36 12 33 Q4 31 7 27 Z" fill="#ee8f8f" />
      <path d="M14 28 H106 L101 35 L95 29 L88 36 L80 29 L72 35 L64 29 L56 36 L48 29 L40 35 L32 29 L24 35 Z" fill="#ffd54a" />
      {/* media barra de arriba: cúpula larga y baja con las puntas redondeadas */}
      <path d="M5 28 C3 18 14 9 34 8 H86 C106 9 117 18 115 28 Z" fill="#e8b26a" stroke={NAVY} strokeWidth="2.5" strokeLinejoin="round" />
      {/* cortes del horno y brillo de la corteza */}
      <path d="M27 15 q7 -3 12 4 M47 13 q7 -3 12 4 M67 13 q7 -3 12 4 M87 15 q6 -2 10 4" fill="none" stroke="#f6d39a" strokeWidth="3" strokeLinecap="round" />
      <path d="M30 11 Q60 7 92 11" fill="none" stroke="#fff3d6" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** Varios bocadillos en una fila (un único plano), centrados en las x dadas (px desde el centro). */
function FilaBocadillos({ xs, size }: { xs: number[]; size: number }) {
  return (
    <div className="am-llena">
      {xs.map((x) => (
        <span key={x} className="br-bocadillo" style={{ left: `calc(50% + ${x - size / 2}px)` }}>
          <BocadilloIcono size={size} />
        </span>
      ))}
    </div>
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
