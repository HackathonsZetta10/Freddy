// Motor de sonido del anuncio de FredOnBoard: todo se sintetiza con Web Audio API (sin archivos).
//
// · Un único AudioContext para toda la página (se crea al primer uso y no se cierra).
// · Cadena del máster: sesión → compresor → volumen general (−12 dB) → silencio → altavoces.
// · Cada reproducción abre una «sesión» (un GainNode propio). Al parar, la sesión hace un
//   fundido a cero en 0,3 s y se detienen todas sus fuentes; la siguiente reproducción abre otra.
// · El reloj manda la animación: `actualizar(s)` se llama en cada fotograma con el segundo de la
//   línea de tiempo y programa, con 120 ms de margen, los efectos y los compases de música que
//   caen en esa ventana, en el instante exacto del AudioContext que les corresponde.
//   Si el contexto está suspendido (autoplay bloqueado) no se acumula nada: al reanudarse sigue
//   desde el punto en que esté la animación.
// · Pausa: `pausar(true)` suspende el AudioContext, con lo que su reloj (`currentTime`) se congela
//   junto con todo lo ya programado (los 120 ms de margen, los ambientes en bucle y las colas de
//   eco). `pausar(false)` lo reanuda: como el reloj del audio y el de la animación se paran a la
//   vez, lo programado sigue cuadrando con `t` y lo nuevo se programa relativo a `currentTime`.
// · Ambientes continuos (habitación, olas, olas a través del casco, murmullo de cabina) se encienden y apagan
//   con fundido según los tramos del guion.

export type Efecto =
  | 'whoosh'
  | 'aterriza'
  | 'tick'
  | 'pop'
  | 'click'
  | 'swoosh'
  | 'chime'
  | 'bocina'
  | 'notificacion'
  | 'vibracion'
  | 'beep'
  | 'acorde'
  | 'vapor'
  | 'bandeja'

/** Sonidos de fondo continuos. */
export type Ambiente = 'olas' | 'casco' | 'cabina' | 'habitacion'

export type Cue = { t: number; efecto: Efecto; vol?: number; dur?: number }

/** Estado de la música en un instante de la línea de tiempo. */
export type SeccionMusica = {
  /** 0–1: volumen del lecho (se aplica con suavidad en cada fotograma). */
  vol: number
  /** Bombo suave, bajo y shaker. */
  ritmo: boolean
  /** Arpegio pulsado. */
  arpegio: boolean
  /** 0–1: apertura del filtro del pad (más brillo = más energía). */
  brillo: number
}

export type GuionSonido = {
  cues: Cue[]
  /** Tramos [desde, hasta] (segundos) de cada ambiente continuo. */
  ambientes: Partial<Record<Ambiente, [number, number][]>>
  musica: (s: number) => SeccionMusica
  /** Segundo en que deja de programarse la música. */
  fin: number
}

const VOLUMEN_GENERAL = 0.25 // ≈ −12 dB
const MARGEN = 0.12 // s de anticipación al programar
const BPM = 100
const PULSO = 60 / BPM // 0,6 s
const COMPAS = PULSO * 4 // 2,4 s
const CLAVE_SILENCIO = 'fob-anuncio-silencio'

// Progresión I–V–vi–IV en re mayor con colores (add9 / 6/9 / m7 / maj7), en MIDI
const ACORDES = [
  { bajo: 38, notas: [50, 54, 57, 64] }, // Dadd9
  { bajo: 45, notas: [49, 52, 57, 59] }, // A6/9 (sin fundamental arriba)
  { bajo: 47, notas: [50, 54, 57, 59] }, // Bm7
  { bajo: 43, notas: [50, 55, 59, 66] }, // Gmaj7
]

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

/* ───────────────────────── Contexto compartido ───────────────────────── */

type Global = {
  ctx: AudioContext
  entrada: AudioNode // donde se conectan las sesiones
  silencio: GainNode
  ruidoBlanco: AudioBuffer
  ruidoRosa: AudioBuffer
}
let global: Global | null = null

function crearGlobal(): Global | null {
  if (global) return global
  const AC: typeof AudioContext | undefined =
    typeof window === 'undefined'
      ? undefined
      : window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  let ctx: AudioContext
  try {
    ctx = new AC({ latencyHint: 'interactive' })
  } catch {
    return null
  }
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -18
  comp.knee.value = 8
  comp.ratio.value = 4
  comp.attack.value = 0.004
  comp.release.value = 0.22
  const general = ctx.createGain()
  general.gain.value = VOLUMEN_GENERAL
  const silencio = ctx.createGain()
  silencio.gain.value = leerSilencio() ? 0 : 1
  comp.connect(general).connect(silencio).connect(ctx.destination)

  const sr = ctx.sampleRate
  const blanco = ctx.createBuffer(1, sr * 2, sr)
  const b = blanco.getChannelData(0)
  for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1

  // Ruido rosa (filtro de Paul Kellet)
  const rosa = ctx.createBuffer(1, sr * 4, sr)
  const r = rosa.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  for (let i = 0; i < r.length; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.016898
    r[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
    b6 = w * 0.115926
  }
  // Fundido en los extremos del bucle para que no haga clic al repetirse
  const f = Math.floor(sr * 0.05)
  for (let i = 0; i < f; i++) {
    const g = i / f
    r[i] *= g
    r[r.length - 1 - i] *= g
  }

  global = { ctx, entrada: comp, silencio, ruidoBlanco: blanco, ruidoRosa: rosa }
  return global
}

export function leerSilencio(): boolean {
  try {
    return localStorage.getItem(CLAVE_SILENCIO) === '1'
  } catch {
    return false
  }
}

function guardarSilencio(v: boolean) {
  try {
    localStorage.setItem(CLAVE_SILENCIO, v ? '1' : '0')
  } catch {
    /* modo privado: no pasa nada */
  }
}

/* ───────────────────────── Sesión de reproducción ───────────────────────── */

class Sesion {
  readonly salida: GainNode
  readonly sfx: GainNode
  readonly musica: GainNode
  readonly eco: DelayNode
  private bucleEco: AudioNode[]
  private fuentes = new Set<AudioScheduledSourceNode>()
  private ambientes = new Map<Ambiente, { parar: (cuando: number) => void }>()
  private cerrada = false

  constructor(private g: Global) {
    const { ctx } = g
    this.salida = ctx.createGain()
    this.salida.gain.value = 1
    this.salida.connect(g.entrada)
    this.sfx = ctx.createGain()
    this.sfx.gain.value = 0.9
    this.sfx.connect(this.salida)
    this.musica = ctx.createGain()
    this.musica.gain.value = 0
    this.musica.connect(this.salida)
    // Eco suave compartido (arpegio y algunos efectos): retardo de ¾ de pulso
    this.eco = ctx.createDelay(1)
    this.eco.delayTime.value = PULSO * 0.75
    const realim = ctx.createGain()
    realim.gain.value = 0.28
    const tono = ctx.createBiquadFilter()
    tono.type = 'lowpass'
    tono.frequency.value = 2600
    const humedo = ctx.createGain()
    humedo.gain.value = 0.35
    this.eco.connect(tono).connect(realim).connect(this.eco)
    tono.connect(humedo).connect(this.salida)
    this.bucleEco = [this.eco, tono, realim, humedo]
  }

  get ctx() {
    return this.g.ctx
  }

  /** Registra una fuente para poder detenerla al parar la sesión. */
  fuente<T extends AudioScheduledSourceNode>(n: T, inicio: number, fin: number): T {
    if (this.cerrada) return n
    this.fuentes.add(n)
    n.onended = () => this.fuentes.delete(n)
    n.start(inicio)
    n.stop(fin)
    return n
  }

  osc(tipo: OscillatorType, f: number, inicio: number, fin: number, destino: AudioNode, detune = 0) {
    const o = this.ctx.createOscillator()
    o.type = tipo
    o.frequency.setValueAtTime(f, inicio)
    o.detune.value = detune
    o.connect(destino)
    return this.fuente(o, inicio, fin)
  }

  ruido(inicio: number, fin: number, destino: AudioNode, rosa = false, bucle = true) {
    const s = this.ctx.createBufferSource()
    s.buffer = rosa ? this.g.ruidoRosa : this.g.ruidoBlanco
    s.loop = bucle
    s.connect(destino)
    return this.fuente(s, inicio, fin)
  }

  ganancia(destino: AudioNode | AudioParam, v = 0) {
    const n = this.ctx.createGain()
    n.gain.value = v
    if (destino instanceof AudioParam) n.connect(destino)
    else n.connect(destino)
    return n
  }

  filtro(tipo: BiquadFilterType, f: number, q: number, destino: AudioNode) {
    const n = this.ctx.createBiquadFilter()
    n.type = tipo
    n.frequency.value = f
    n.Q.value = q
    n.connect(destino)
    return n
  }

  panorama(p: number, destino: AudioNode) {
    if (!this.ctx.createStereoPanner) return destino
    const n = this.ctx.createStereoPanner()
    n.pan.value = p
    n.connect(destino)
    return n
  }

  iniciarAmbiente(a: Ambiente, cuando: number) {
    if (this.ambientes.has(a) || this.cerrada) return
    this.ambientes.set(a, AMBIENTES[a](this, cuando))
  }

  pararAmbiente(a: Ambiente, cuando: number) {
    this.ambientes.get(a)?.parar(cuando)
    this.ambientes.delete(a)
  }

  pararAmbientes(cuando: number) {
    for (const a of [...this.ambientes.keys()]) this.pararAmbiente(a, cuando)
  }

  hayAmbiente(a?: Ambiente) {
    return a ? this.ambientes.has(a) : this.ambientes.size > 0
  }

  cerrar(fundido = 0.3) {
    if (this.cerrada) return
    this.cerrada = true
    const ahora = this.ctx.currentTime
    const g = this.salida.gain
    g.cancelScheduledValues(ahora)
    g.setValueAtTime(g.value, ahora)
    g.linearRampToValueAtTime(0, ahora + fundido)
    const fin = ahora + fundido + 0.02
    this.fuentes.forEach((n) => {
      try {
        n.stop(fin)
      } catch {
        /* ya parada */
      }
    })
    this.fuentes.clear()
    window.setTimeout(() => {
      // Romper el bucle de realimentación del eco para que el recolector pueda liberarlo
      for (const n of [this.salida, ...this.bucleEco]) {
        try {
          n.disconnect()
        } catch {
          /* ya desconectado */
        }
      }
    }, (fundido + 0.15) * 1000)
  }
}

/* ───────────────────────── Envolventes ───────────────────────── */

/** Ataque lineal y caída exponencial: el «golpe» típico de una percusión o una campana. */
function percusion(g: AudioParam, t0: number, pico: number, ataque: number, caida: number) {
  g.setValueAtTime(0, t0)
  g.linearRampToValueAtTime(pico, t0 + ataque)
  g.exponentialRampToValueAtTime(0.0001, t0 + ataque + caida)
}

/** Ataque, sostenido y relajación (pads y bocina). */
function adsr(g: AudioParam, t0: number, pico: number, ataque: number, sost: number, rel: number) {
  g.setValueAtTime(0, t0)
  g.linearRampToValueAtTime(pico, t0 + ataque)
  g.setValueAtTime(pico, t0 + ataque + sost)
  g.linearRampToValueAtTime(0, t0 + ataque + sost + rel)
}

/* ───────────────────────── Efectos ───────────────────────── */

/** Ruido filtrado con barrido de frecuencia y paneo: el móvil cae en escena. */
function whoosh(s: Sesion, t: number, vol: number, dur: number) {
  const pan = s.panorama(-0.5, s.sfx)
  if ('pan' in pan) {
    const p = (pan as StereoPannerNode).pan
    p.setValueAtTime(-0.6, t)
    p.linearRampToValueAtTime(0.25, t + dur)
  }
  const g = s.ganancia(pan)
  const bp = s.filtro('bandpass', 300, 1.4, g)
  bp.frequency.setValueAtTime(260, t)
  bp.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.6)
  bp.frequency.exponentialRampToValueAtTime(500, t + dur)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.55 * vol, t + dur * 0.6)
  g.gain.linearRampToValueAtTime(0, t + dur)
  s.ruido(t, t + dur + 0.05, bp)
  // cuerpo grave que «baja» con el móvil
  const g2 = s.ganancia(s.sfx)
  const o = s.osc('sine', 180, t, t + dur + 0.05, g2)
  o.frequency.exponentialRampToValueAtTime(70, t + dur)
  g2.gain.setValueAtTime(0, t)
  g2.gain.linearRampToValueAtTime(0.12 * vol, t + dur * 0.7)
  g2.gain.linearRampToValueAtTime(0, t + dur)
}

/** Golpe suave del móvil al posarse sobre la mesa. */
function aterriza(s: Sesion, t: number, vol: number) {
  const g = s.ganancia(s.sfx)
  const o = s.osc('sine', 130, t, t + 0.3, g)
  o.frequency.exponentialRampToValueAtTime(48, t + 0.18)
  percusion(g.gain, t, 0.5 * vol, 0.004, 0.24)
  const g2 = s.ganancia(s.sfx)
  const lp = s.filtro('lowpass', 1400, 0.7, g2)
  s.ruido(t, t + 0.08, lp)
  percusion(g2.gain, t, 0.22 * vol, 0.002, 0.06)
}

/** Tic de rueda: muy corto y agudo; el volumen sigue a la velocidad del scroll. */
function tick(s: Sesion, t: number, vol: number) {
  const g = s.ganancia(s.panorama(0.15, s.sfx))
  const bp = s.filtro('bandpass', 4200, 6, g)
  s.ruido(t, t + 0.03, bp, false, false)
  percusion(g.gain, t, 0.5 * vol, 0.001, 0.018)
  const g2 = s.ganancia(s.sfx)
  s.osc('sine', 2600, t, t + 0.03, g2)
  percusion(g2.gain, t, 0.05 * vol, 0.001, 0.012)
}

/** «Pop» de burbuja: subida rápida de tono. */
function pop(s: Sesion, t: number, vol: number) {
  const g = s.ganancia(s.sfx)
  const o = s.osc('sine', 320, t, t + 0.2, g)
  o.frequency.exponentialRampToValueAtTime(980, t + 0.07)
  percusion(g.gain, t, 0.34 * vol, 0.005, 0.13)
  const g2 = s.ganancia(s.sfx)
  const o2 = s.osc('triangle', 640, t, t + 0.2, g2)
  o2.frequency.exponentialRampToValueAtTime(1960, t + 0.07)
  percusion(g2.gain, t, 0.06 * vol, 0.005, 0.1)
}

/** Click de botón táctil. */
function click(s: Sesion, t: number, vol: number) {
  const g = s.ganancia(s.sfx)
  const bp = s.filtro('bandpass', 2400, 2, g)
  s.ruido(t, t + 0.04, bp, false, false)
  percusion(g.gain, t, 0.6 * vol, 0.001, 0.025)
  const g2 = s.ganancia(s.sfx)
  const o = s.osc('sine', 1500, t, t + 0.08, g2)
  o.frequency.exponentialRampToValueAtTime(700, t + 0.05)
  percusion(g2.gain, t, 0.22 * vol, 0.001, 0.05)
}

/** Barrido ascendente que acelera: la cámara atraviesa la pantalla. */
function swoosh(s: Sesion, t: number, vol: number, dur: number) {
  const g = s.ganancia(s.sfx)
  const bp = s.filtro('bandpass', 200, 0.9, g)
  bp.frequency.setValueAtTime(180, t)
  bp.frequency.exponentialRampToValueAtTime(5200, t + dur * 0.92)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.18 * vol, t + dur * 0.5)
  g.gain.linearRampToValueAtTime(0.6 * vol, t + dur * 0.9)
  g.gain.linearRampToValueAtTime(0, t + dur + 0.12)
  s.ruido(t, t + dur + 0.2, bp)
  // tono que sube (riser) muy discreto
  const g2 = s.ganancia(s.eco)
  const g3 = s.ganancia(s.sfx)
  const o = s.osc('sawtooth', 110, t, t + dur + 0.2, s.filtro('lowpass', 1200, 0.5, g3))
  o.frequency.exponentialRampToValueAtTime(880, t + dur)
  o.connect(g2)
  g3.gain.setValueAtTime(0, t)
  g3.gain.linearRampToValueAtTime(0.05 * vol, t + dur * 0.9)
  g3.gain.linearRampToValueAtTime(0, t + dur + 0.1)
  g2.gain.value = 0.02 * vol
}

/** Campanita de pago confirmado: arpegio mayor ascendente (do–mi–sol–do). */
function chime(s: Sesion, t: number, vol: number) {
  const notas = [1046.5, 1318.5, 1568, 2093]
  notas.forEach((f, i) => {
    const t0 = t + i * 0.085
    const g = s.ganancia(s.sfx)
    s.osc('sine', f, t0, t0 + 1.4, g)
    percusion(g.gain, t0, 0.16 * vol, 0.004, 1.1 - i * 0.12)
    const g2 = s.ganancia(s.sfx)
    s.osc('sine', f * 2.01, t0, t0 + 0.6, g2)
    percusion(g2.gain, t0, 0.035 * vol, 0.002, 0.4)
    const e = s.ganancia(s.eco, 0.05 * vol)
    g.connect(e)
  })
}

/** Bocina grave de barco, corta y suave, con un eco lejano. */
function bocina(s: Sesion, t: number, vol: number, dur: number) {
  const g = s.ganancia(s.sfx)
  const lp = s.filtro('lowpass', 520, 1.2, g)
  ;[0, 7, -6].forEach((cents, i) => {
    const o = s.osc('sawtooth', 84, t, t + dur + 0.8, lp, cents)
    o.frequency.setValueAtTime(76, t)
    o.frequency.exponentialRampToValueAtTime(84, t + 0.18)
    if (i === 2) o.frequency.setValueAtTime(84 * 2, t)
  })
  s.osc('sine', 42, t, t + dur + 0.8, lp)
  adsr(g.gain, t, 0.34 * vol, 0.16, dur, 0.55)
  // eco de puerto (retardo compartido de la sesión)
  g.connect(s.ganancia(s.eco, 0.45))
}

/** «Ding-ding» de notificación (campana con parcial inarmónico). */
function notificacion(s: Sesion, t: number, vol: number) {
  ;[
    [0, 1568],
    [0.16, 2093],
  ].forEach(([dt, f]) => {
    const t0 = t + dt
    const g = s.ganancia(s.sfx)
    s.osc('sine', f, t0, t0 + 1, g)
    percusion(g.gain, t0, 0.22 * vol, 0.003, 0.75)
    const g2 = s.ganancia(s.sfx)
    s.osc('sine', f * 2.76, t0, t0 + 0.4, g2)
    percusion(g2.gain, t0, 0.05 * vol, 0.002, 0.22)
    g.connect(s.ganancia(s.eco, 0.06 * vol))
  })
}

/** Zumbido grave e intermitente del motor de vibración. */
function vibracion(s: Sesion, t: number, vol: number, dur: number) {
  const g = s.ganancia(s.sfx)
  const lp = s.filtro('lowpass', 420, 2, g)
  s.osc('sawtooth', 152, t, t + dur + 0.05, lp)
  s.osc('square', 76, t, t + dur + 0.05, s.ganancia(lp, 0.4))
  // intermitencia: 3 golpes por pulso
  const n = 3
  const paso = dur / n
  g.gain.setValueAtTime(0, t)
  for (let i = 0; i < n; i++) {
    const a = t + i * paso
    g.gain.setValueAtTime(0, a)
    g.gain.linearRampToValueAtTime(0.32 * vol, a + 0.015)
    g.gain.setValueAtTime(0.32 * vol, a + paso * 0.62)
    g.gain.linearRampToValueAtTime(0, a + paso * 0.7)
  }
}

/** «Beep» del lector de QR. */
function beep(s: Sesion, t: number, vol: number) {
  const g = s.ganancia(s.sfx)
  const lp = s.filtro('lowpass', 5200, 0.7, g)
  s.osc('square', 1975.5, t, t + 0.2, lp)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.09 * vol, t + 0.006)
  g.gain.setValueAtTime(0.09 * vol, t + 0.13)
  g.gain.linearRampToValueAtTime(0, t + 0.15)
}

/** Acorde final ascendente (re mayor add9), con brillo que se abre y una cola larga. */
function acorde(s: Sesion, t: number, vol: number) {
  const notas = [50, 57, 62, 64, 66, 69, 74, 78] // D3 A3 D4 E4 F#4 A4 D5 F#5
  const g = s.ganancia(s.sfx)
  const lp = s.filtro('lowpass', 600, 0.8, g)
  lp.frequency.setValueAtTime(500, t)
  lp.frequency.exponentialRampToValueAtTime(3600, t + 0.9)
  lp.frequency.exponentialRampToValueAtTime(1400, t + 3.8)
  adsr(g.gain, t, 0.5 * vol, 0.05, 1.6, 2.4)
  g.connect(s.ganancia(s.eco, 0.12 * vol))
  notas.forEach((m, i) => {
    const t0 = t + i * 0.07
    const gv = s.ganancia(lp)
    adsr(gv.gain, t0, 0.075, 0.12, 2.2 - i * 0.05, 1.6)
    s.osc('sawtooth', hz(m), t0, t0 + 4.4, gv, -6)
    s.osc('sawtooth', hz(m), t0, t0 + 4.4, gv, 6)
  })
  // brillo de campana arriba y bajo
  const gb = s.ganancia(s.sfx)
  s.osc('sine', hz(38), t, t + 4.2, gb)
  adsr(gb.gain, t, 0.22 * vol, 0.08, 1.8, 2)
  ;[86, 90, 93].forEach((m, i) => {
    const t0 = t + 0.5 + i * 0.09
    const gc = s.ganancia(s.sfx)
    s.osc('sine', hz(m), t0, t0 + 2.2, gc)
    percusion(gc.gain, t0, 0.04 * vol, 0.01, 1.8)
    gc.connect(s.ganancia(s.eco, 0.5))
  })
}

/** Bus de un ambiente continuo: sube en `entra` s y, al pararlo, baja en `sale` s y detiene sus fuentes. */
function busAmbiente(s: Sesion, t: number, entra: number, sale: number) {
  const { ctx } = s
  const fuentes: AudioScheduledSourceNode[] = []
  const bus = s.ganancia(s.sfx)
  bus.gain.setValueAtTime(0, t)
  bus.gain.linearRampToValueAtTime(1, t + entra)
  return {
    bus,
    fuentes,
    parar(cuando: number) {
      const ahora = Math.max(cuando, ctx.currentTime)
      bus.gain.cancelScheduledValues(ahora)
      bus.gain.setValueAtTime(bus.gain.value, ahora)
      bus.gain.linearRampToValueAtTime(0, ahora + sale)
      for (const f of fuentes) {
        try {
          f.stop(ahora + sale + 0.1)
        } catch {
          /* ya parada */
        }
      }
    },
  }
}

/**
 * Murmullo de olas: ruido rosa filtrado con dos LFO (volumen y filtro), en estéreo.
 * `apagado`: las mismas olas oídas desde dentro, a través del casco (filtro muy grave, sin espuma).
 */
function olas(s: Sesion, t: number, apagado = false) {
  const a = busAmbiente(s, t, apagado ? 1.2 : 1.6, apagado ? 1 : 1.2)
  const lados: [number, number, number][] = [
    [-0.55, 0.11, 0.071],
    [0.55, 0.083, 0.053],
  ]
  for (const [pan, fVol, fFil] of lados) {
    const g = s.ganancia(s.panorama(apagado ? pan * 0.5 : pan, a.bus), apagado ? 0.2 : 0.16)
    const lp = s.filtro('lowpass', apagado ? 230 : 700, apagado ? 0.7 : 0.4, g)
    a.fuentes.push(
      s.ruido(t, t + 3600, lp, true),
      // LFO de volumen: la ola que llega y se retira (dentro, golpea el casco más despacio)
      s.osc('sine', apagado ? fVol * 0.8 : fVol, t, t + 3600, s.ganancia(g.gain, apagado ? 0.14 : 0.11)),
      // LFO del filtro: espuma más brillante en la cresta
      s.osc('sine', fFil, t, t + 3600, s.ganancia(lp.frequency, apagado ? 90 : 380)),
    )
  }
  if (!apagado) {
    // capa de espuma aguda muy baja
    const ge = s.ganancia(a.bus, 0.025)
    a.fuentes.push(
      s.ruido(t, t + 3600, s.filtro('highpass', 3500, 0.5, ge), false),
      s.osc('sine', 0.09, t, t + 3600, s.ganancia(ge.gain, 0.02)),
    )
  }
  return a
}

/**
 * Ambiente de cabina: murmullo de pasajeros (ruido rosa en dos bandas de voz con LFO lentos,
 * sin palabras) y el zumbido grave de los motores del barco.
 */
function cabina(s: Sesion, t: number) {
  const a = busAmbiente(s, t, 1, 1)
  // motores: grave, constante
  const gm = s.ganancia(a.bus, 0.2)
  a.fuentes.push(s.ruido(t, t + 3600, s.filtro('lowpass', 130, 0.9, gm), true))
  const gz = s.ganancia(a.bus, 0.018)
  a.fuentes.push(s.osc('sine', 49, t, t + 3600, gz), s.osc('sine', 98.3, t, t + 3600, s.ganancia(a.bus, 0.006)))
  // murmullo: dos «formantes» de voz que respiran a ritmos distintos, uno a cada lado
  const bandas: [number, number, number, number, number][] = [
    // pan, frecuencia, Q, nivel, LFO
    [-0.35, 430, 0.8, 0.07, 0.23],
    [0.35, 950, 1.3, 0.03, 0.37],
  ]
  for (const [pan, f, q, nivel, lfo] of bandas) {
    const g = s.ganancia(s.panorama(pan, a.bus), nivel)
    a.fuentes.push(
      s.ruido(t, t + 3600, s.filtro('bandpass', f, q, g), true),
      s.osc('sine', lfo, t, t + 3600, s.ganancia(g.gain, nivel * 0.45)),
    )
  }
  return a
}

/**
 * Ambiente de habitación (apertura y mesa): tono de sala muy bajo (ruido rosa grave y apagado, como
 * una casa en silencio con la calle lejos) y un soplo de aire que respira despacio. Sin nada
 * reconocible, para que no compita con el lecho musical.
 */
function habitacion(s: Sesion, t: number) {
  const a = busAmbiente(s, t, 1.4, 0.9)
  const g = s.ganancia(a.bus, 0.085)
  a.fuentes.push(s.ruido(t, t + 3600, s.filtro('lowpass', 300, 0.6, g), true))
  // aire: banda media muy baja, un poco a la izquierda (la ventana)
  const ga = s.ganancia(s.panorama(-0.3, a.bus), 0.014)
  a.fuentes.push(
    s.ruido(t, t + 3600, s.filtro('bandpass', 1700, 0.45, ga), true),
    s.osc('sine', 0.06, t, t + 3600, s.ganancia(ga.gain, 0.007)),
  )
  return a
}

const AMBIENTES: Record<Ambiente, (s: Sesion, t: number) => { parar: (cuando: number) => void }> = {
  habitacion,
  olas: (s, t) => olas(s, t),
  casco: (s, t) => olas(s, t, true),
  cabina,
}

/** Máquina de café: vapor del espumador (ruido agudo con aleteo) y burbujeo de la leche. */
function vapor(s: Sesion, t: number, vol: number, dur: number) {
  const g = s.ganancia(s.panorama(0.2, s.sfx))
  const bp = s.filtro('bandpass', 5200, 0.7, g)
  s.ruido(t, t + dur + 0.5, s.filtro('highpass', 2200, 0.6, bp))
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.32 * vol, t + 0.12)
  g.gain.setValueAtTime(0.32 * vol, t + dur - 0.3)
  g.gain.linearRampToValueAtTime(0, t + dur + 0.35)
  // aleteo del chorro de vapor
  s.osc('sine', 13, t, t + dur + 0.5, s.ganancia(g.gain, 0.05 * vol))
  // burbujeo grave de la leche (segunda mitad)
  const t2 = t + dur * 0.35
  const gb = s.ganancia(s.sfx)
  s.ruido(t2, t + dur + 0.5, s.filtro('lowpass', 650, 1.2, gb), true)
  gb.gain.setValueAtTime(0, t2)
  gb.gain.linearRampToValueAtTime(0.16 * vol, t2 + 0.25)
  gb.gain.setValueAtTime(0.16 * vol, t + dur - 0.3)
  gb.gain.linearRampToValueAtTime(0, t + dur + 0.3)
  s.osc('square', 9, t2, t + dur + 0.5, s.ganancia(gb.gain, 0.1 * vol))
}

/** La bandeja se desliza sobre la encimera y la taza tintinea al pararse. */
function bandeja(s: Sesion, t: number, vol: number, dur: number) {
  const g = s.ganancia(s.sfx)
  const bp = s.filtro('bandpass', 900, 0.9, g)
  bp.frequency.setValueAtTime(700, t)
  bp.frequency.linearRampToValueAtTime(1100, t + dur)
  s.ruido(t, t + dur + 0.1, bp)
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(0.2 * vol, t + dur * 0.3)
  g.gain.linearRampToValueAtTime(0, t + dur)
  // tintineo de la taza sobre el plato
  const tc = t + dur
  ;[
    [2650, 0.07],
    [3970, 0.035],
  ].forEach(([f, v]) => {
    const gc = s.ganancia(s.sfx)
    s.osc('sine', f, tc, tc + 0.5, gc)
    percusion(gc.gain, tc, v * vol, 0.002, 0.35)
  })
  // golpe sordo al pararse
  const gt = s.ganancia(s.sfx)
  const o = s.osc('sine', 160, tc, tc + 0.2, gt)
  o.frequency.exponentialRampToValueAtTime(70, tc + 0.12)
  percusion(gt.gain, tc, 0.18 * vol, 0.003, 0.14)
}

const EFECTOS: Record<Efecto, (s: Sesion, t: number, vol: number, dur: number) => void> = {
  whoosh,
  aterriza,
  tick,
  pop,
  click,
  swoosh,
  chime,
  bocina,
  notificacion,
  vibracion,
  beep,
  acorde,
  vapor,
  bandeja,
}

const DURACION_POR_DEFECTO: Partial<Record<Efecto, number>> = {
  whoosh: 1.3,
  swoosh: 1.6,
  bocina: 1.1,
  vibracion: 0.5,
  vapor: 1.8,
  bandeja: 1,
}

/* ───────────────────────── Música ───────────────────────── */

function pad(s: Sesion, t: number, acorde: (typeof ACORDES)[number], brillo: number) {
  const dur = COMPAS
  const g = s.ganancia(s.musica)
  const lp = s.filtro('lowpass', 500 + 1700 * brillo, 0.6, g)
  adsr(g.gain, t, 1, 0.5, dur - 0.5, 0.9)
  for (const m of acorde.notas) {
    s.osc('sawtooth', hz(m), t, t + dur + 1, s.ganancia(lp, 0.032), -8)
    s.osc('sawtooth', hz(m), t, t + dur + 1, s.ganancia(lp, 0.032), 8)
  }
  // capa senoidal una octava arriba (aire)
  const ga = s.ganancia(s.musica)
  adsr(ga.gain, t, 0.022, 0.8, dur - 0.8, 0.9)
  s.osc('sine', hz(acorde.notas[3] + 12), t, t + dur + 1, ga)
}

function bombo(s: Sesion, t: number) {
  const g = s.ganancia(s.musica)
  const o = s.osc('sine', 150, t, t + 0.4, g)
  o.frequency.exponentialRampToValueAtTime(46, t + 0.12)
  percusion(g.gain, t, 0.4, 0.003, 0.32)
}

function bajo(s: Sesion, t: number, m: number) {
  const g = s.ganancia(s.musica)
  const lp = s.filtro('lowpass', 380, 0.8, g)
  s.osc('triangle', hz(m), t, t + PULSO * 1.8, lp)
  adsr(g.gain, t, 0.3, 0.02, PULSO * 1.3, 0.3)
}

function shaker(s: Sesion, t: number, v: number) {
  const g = s.ganancia(s.panorama(0.3, s.musica))
  s.ruido(t, t + 0.08, s.filtro('highpass', 7500, 0.7, g), false, false)
  percusion(g.gain, t, 0.07 * v, 0.004, 0.05)
}

function nota(s: Sesion, t: number, m: number) {
  const g = s.ganancia(s.musica)
  const lp = s.filtro('lowpass', 3200, 0.7, g)
  s.osc('triangle', hz(m), t, t + 0.5, lp)
  s.osc('sine', hz(m + 12), t, t + 0.3, s.ganancia(lp, 0.3))
  percusion(g.gain, t, 0.085, 0.004, 0.32)
  g.connect(s.ganancia(s.eco, 0.5))
}

/** Programa todo lo que suena en el pulso `b` (una corchea = medio pulso). */
function pulso(s: Sesion, b: number, cuando: number, sec: SeccionMusica) {
  const enCompas = b % 4
  const ac = ACORDES[Math.floor(b / 4) % ACORDES.length]
  if (enCompas === 0) pad(s, cuando, ac, sec.brillo)
  if (sec.ritmo) {
    if (enCompas === 0 || enCompas === 2) {
      bombo(s, cuando)
      bajo(s, cuando, ac.bajo)
    }
    shaker(s, cuando + PULSO / 2, 1)
    shaker(s, cuando, 0.45)
  }
  if (sec.arpegio) {
    const tonos = [...ac.notas.map((m) => m + 12), ac.notas[1] + 24]
    const patron = [0, 2, 1, 3, 4, 3, 1, 2]
    for (let i = 0; i < 2; i++) {
      const idx = patron[(enCompas * 2 + i) % patron.length]
      nota(s, cuando + i * (PULSO / 2), tonos[idx])
    }
  }
}

/* ───────────────────────── Motor público ───────────────────────── */

export type EstadoAudio = 'sin-audio' | 'activo' | 'bloqueado'

export type MotorSonido = {
  /** Abre una sesión nueva desde el segundo 0 (y quita la pausa). Devuelve si el audio está sonando. */
  iniciar(): Promise<EstadoAudio>
  /** Llamar en cada fotograma con el segundo actual de la línea de tiempo (no mientras está en pausa). */
  actualizar(s: number): void
  /** Fundido a silencio en 0,3 s y parada de todos los nodos. */
  detener(): void
  /** Intenta reanudar el contexto tras un gesto del usuario. */
  desbloquear(): Promise<EstadoAudio>
  /**
   * Pausa (suspende el AudioContext: se congela su reloj con todo lo programado) o reanuda.
   * La promesa se resuelve cuando el audio vuelve a correr (o a los 300 ms como mucho), para que
   * la animación arranque a la vez que el sonido.
   */
  pausar(v: boolean): Promise<void>
  silenciar(v: boolean): void
  estado(): EstadoAudio
  alCambiarEstado(fn: (e: EstadoAudio) => void): () => void
}

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export function crearMotorSonido(guion: GuionSonido): MotorSonido {
  let sesion: Sesion | null = null
  let proxPulso = 0
  const cues = [...guion.cues].sort((a, b) => a.t - b.t)
  let proxCue = 0
  const oyentes = new Set<(e: EstadoAudio) => void>()
  const ambientes = Object.entries(guion.ambientes) as [Ambiente, [number, number][]][]
  // Pausa pedida por el usuario: mientras dura, el estado que se anuncia es el de antes de pausar
  // (así no aparece el aviso de «audio bloqueado» por la suspensión voluntaria).
  let pausado = false
  let estadoAntes: EstadoAudio = 'activo'
  let reanudando = false

  const estadoReal = (): EstadoAudio => {
    const g = global
    if (!g) return typeof window !== 'undefined' && (window.AudioContext || 'webkitAudioContext' in window) ? 'bloqueado' : 'sin-audio'
    return g.ctx.state === 'running' ? 'activo' : 'bloqueado'
  }
  const estado = (): EstadoAudio => (pausado || reanudando ? estadoAntes : estadoReal())
  const avisar = () => {
    const e = estado()
    oyentes.forEach((fn) => fn(e))
  }

  const reanudar = async (): Promise<EstadoAudio> => {
    const g = crearGlobal()
    if (!g) return 'sin-audio'
    if (g.ctx.state !== 'running' && !pausado) {
      try {
        await Promise.race([g.ctx.resume(), esperar(500)])
      } catch {
        /* sin gesto del usuario */
      }
    }
    avisar()
    return estado()
  }

  return {
    async iniciar() {
      sesion?.cerrar()
      pausado = false
      reanudando = false
      const g = crearGlobal()
      if (!g) return 'sin-audio'
      g.ctx.onstatechange = avisar
      sesion = new Sesion(g)
      proxPulso = 0
      proxCue = 0
      return reanudar()
    },

    actualizar(s) {
      const g = global
      const ses = sesion
      if (!g || !ses || pausado || reanudando) return
      const vent = s + MARGEN
      if (g.ctx.state !== 'running') {
        // Sin audio todavía: no se programa nada. Al reanudarse, los bucles de abajo descartan
        // lo que ya llegue tarde, así que no se acumulan sonidos atrasados.
        if (ses.hayAmbiente()) ses.pararAmbientes(g.ctx.currentTime)
        return
      }
      const ahora = g.ctx.currentTime
      const aAudio = (x: number) => ahora + Math.max(0, x - s)

      // Efectos puntuales. Los que llegan con más de 0,25 s de retraso se descartan.
      while (proxCue < cues.length && cues[proxCue].t <= vent) {
        const c = cues[proxCue++]
        if (c.t < s - 0.25) continue
        EFECTOS[c.efecto](ses, aAudio(c.t), c.vol ?? 1, c.dur ?? DURACION_POR_DEFECTO[c.efecto] ?? 1)
      }

      // Ambientes continuos (habitación, olas, casco, cabina)
      for (const [a, tramos] of ambientes) {
        const dentro = tramos.some(([x, y]) => s >= x && s < y)
        if (dentro && !ses.hayAmbiente(a)) ses.iniciarAmbiente(a, ahora + 0.02)
        if (!dentro && ses.hayAmbiente(a)) ses.pararAmbiente(a, ahora)
      }

      // Volumen del lecho musical, suavizado
      const sec = guion.musica(s)
      ses.musica.gain.setTargetAtTime(sec.vol * 0.55, ahora, 0.08)

      // Música por pulsos
      while (proxPulso * PULSO <= vent && proxPulso * PULSO < guion.fin) {
        const tb = proxPulso * PULSO
        if (tb >= s - 0.1) pulso(ses, proxPulso, aAudio(tb), guion.musica(tb))
        proxPulso++
      }
    },

    detener() {
      if (sesion) {
        // En pausa el reloj del audio está parado: el fundido se completará al reanudarse (la
        // siguiente sesión reanuda el contexto); se acorta para que no quede nada colgando.
        sesion.pararAmbientes(sesion.ctx.currentTime)
        sesion.cerrar(pausado ? 0.02 : 0.3)
      }
      sesion = null
      pausado = false
      reanudando = false
    },

    desbloquear: reanudar,

    async pausar(v) {
      const g = global
      if (v) {
        if (pausado) return
        if (!reanudando) estadoAntes = estadoReal()
        pausado = true
        if (g && g.ctx.state === 'running') {
          try {
            await g.ctx.suspend()
          } catch {
            /* ya suspendido */
          }
        }
        return
      }
      if (!pausado) return
      pausado = false
      if (!g || g.ctx.state === 'running') {
        avisar()
        return
      }
      // Reanudar es un gesto del usuario (tecla o clic), así que también desbloquea el audio si el
      // navegador lo tenía bloqueado.
      reanudando = true
      try {
        await Promise.race([g.ctx.resume(), esperar(300)])
      } catch {
        /* sin permiso: seguirá en silencio */
      }
      reanudando = false
      // Si se volvió a pausar mientras se reanudaba, se suspende otra vez
      if (pausado && (g.ctx.state as AudioContextState) === 'running') {
        try {
          await g.ctx.suspend()
        } catch {
          /* ya suspendido */
        }
      }
      avisar()
    },

    silenciar(v) {
      guardarSilencio(v)
      const g = global
      if (!g) return
      const p = g.silencio.gain
      const ahora = g.ctx.currentTime
      p.cancelScheduledValues(ahora)
      p.setValueAtTime(p.value, ahora)
      p.linearRampToValueAtTime(v ? 0 : 1, ahora + 0.08)
    },

    estado,

    alCambiarEstado(fn) {
      oyentes.add(fn)
      return () => oyentes.delete(fn)
    },
  }
}
