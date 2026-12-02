/**
 * FredOnBoard · demo en vivo con Supabase (solo pedidos y alias).
 *
 * Todo lo demás (carta, inventario, bonos, reloj, bot) sigue siendo local en store.ts.
 *  - Si faltan las variables VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY, `cliente` es null y todo
 *    se degrada a modo local sin lanzar errores (las funciones devuelven `{ ok: false, ... }`).
 *  - Store propio de pedidos en vivo (`usePedidosVivo` / `getPedidosVivo`): no forma parte de ProtoState, así que los reinicios
 *    locales (resetDemo, nueva travesía) no lo tocan. La barra y el manager lo integran en ProtoState con `conectarPanel()` de store.ts.
 *  - Tiempo real robusto: además del canal realtime, recarga completa cada 5 s, al recuperar el foco o la visibilidad y al volver `online`.
 *  - Vaciado (`reiniciarDemo`): avisa a los oyentes de `alVaciar(cb)` de este documento y, por BroadcastChannel, a los de los demás
 *    documentos del mismo navegador (iframes de barra y manager); store.ts se registra ahí para quitar de ProtoState los pedidos en vivo.
 *  - Para el móvil del pasajero, `suscribirMisPedidos(alias, cb)` avisa de sus propios pedidos (carga inicial + tiempo real + recarga cada 6 s).
 *
 * Dependencias: este módulo solo importa TIPOS de store.ts (store.ts sí importa funciones de aquí), para evitar el ciclo en ejecución.
 */
import { useSyncExternalStore } from 'react'
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js'
import type { EstadoPedido, Pedido } from './store'

// ---------------------------------------------------------------- cliente
const URL_SUPABASE = import.meta.env.VITE_SUPABASE_URL?.trim()
const CLAVE_SUPABASE = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

/** Cliente de Supabase con la clave publishable, o null si falta alguna variable (modo local). */
export const cliente: SupabaseClient | null = (() => {
  if (!URL_SUPABASE || !CLAVE_SUPABASE) return null
  try {
    return createClient(URL_SUPABASE, CLAVE_SUPABASE, { auth: { persistSession: false, autoRefreshToken: false } })
  } catch (e) {
    console.warn('[vivo] no se pudo crear el cliente de Supabase', e)
    return null
  }
})()

/** ¿Está configurado Supabase? (hay cliente). Con un fallo de red sigue siendo true: mira `getConexion()` para el estado real. */
export const hayVivo = () => cliente !== null

// ---------------------------------------------------------------- estado de conexión
export type Conexion = 'vivo' | 'local' | 'sin-conexion'
let conexion: Conexion = cliente ? 'vivo' : 'local'
const subsConexion = new Set<() => void>()
function setConexion(c: Conexion) {
  if (!cliente || conexion === c) return
  conexion = c
  subsConexion.forEach((f) => f())
}
/** Momento (ms locales) de la última carga que fue bien (del panel o del pasajero). */
let ultimaCargaOk = 0
/** Un error del canal realtime solo marca 'sin-conexion' si tampoco van bien las recargas periódicas. */
function errorCanal() {
  if (Date.now() - ultimaCargaOk > 12000) setConexion('sin-conexion')
}
export const getConexion = () => conexion
/** 'local' sin cliente · 'sin-conexion' si falla la carga, el canal o una escritura · 'vivo' en otro caso. */
export function useConexion(): Conexion {
  return useSyncExternalStore(
    (f) => {
      subsConexion.add(f)
      return () => {
        subsConexion.delete(f)
      }
    },
    () => conexion,
    () => conexion,
  )
}

// ---------------------------------------------------------------- tipos de la tabla
/** Lo que se guarda en `payload` (jsonb): el resto del Pedido de store.ts. */
export type PayloadPedido = Omit<Pedido, 'id' | 'clientKey' | 'nombre' | 'estado' | 'vivo' | 'manual' | 'bot'>
/** Fila de `public.pedidos`. */
export type FilaPedido = {
  numero: number
  client_key: string
  alias: string
  estado: EstadoPedido
  oculto: boolean
  payload: PayloadPedido
  creado_en: string
  actualizado_en: string
}

/** Pedido local → payload para Supabase (quita lo que ya va en columnas propias). */
export function payloadDe(p: Pedido): PayloadPedido {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id, clientKey, nombre, estado, vivo, manual, bot, remoto, oculto, escritoEn, integradoEn, ...resto } = p
  return resto
}

/** Fila de Supabase → Pedido local (id = numero, nombre = alias, vivo: true). */
export function pedidoDeFila(f: FilaPedido): Pedido {
  return { ...f.payload, t: { ...(f.payload?.t ?? {}) }, id: Number(f.numero), clientKey: f.client_key, nombre: f.alias, estado: f.estado, vivo: true }
}

// ---------------------------------------------------------------- utilidades internas
type ErrorSb = { code?: string; message?: string } | null
const espera = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
/** Fallo de red o del servidor (reintentable), frente a un error de Postgres con código SQLSTATE o de PostgREST. */
function esErrorRed(error: ErrorSb, status?: number) {
  if (!error) return false
  if (status === 0 || (status !== undefined && status >= 500)) return true
  return !error.code
}
const normalizarFila = (f: FilaPedido): FilaPedido => ({ ...f, numero: Number(f.numero) })

// ---------------------------------------------------------------- alias
const NOMBRES_ALIAS = [
  'Drago', 'Cardón', 'Tabaiba', 'Verode', 'Bejeque', 'Tajinaste', 'Retama', 'Sabina', 'Viñátigo', 'Mocán', 'Bicácaro', 'Pino canario', 'Violeta',
  'Perenquén', 'Lagarto tizón', 'Guirre', 'Hubara', 'Pinzón azul', 'Pardela', 'Capirote', 'Guincho', 'Alcaudón', 'Chuchanga', 'Mirlo', 'Canario', 'Paloma rabiche',
]
export const MAX_ALIAS = 20

/** Alias sugerido: flora o fauna canaria + número de 1 a 99 («Drago 22»). Nunca devuelve `evitar` (sin distinguir mayúsculas). */
export function generarAlias(evitar?: string): string {
  const no = evitar?.trim().toLocaleLowerCase('es')
  for (let i = 0; i < 20; i++) {
    const a = `${NOMBRES_ALIAS[Math.floor(Math.random() * NOMBRES_ALIAS.length)]} ${1 + Math.floor(Math.random() * 99)}`.slice(0, MAX_ALIAS)
    if (a.toLocaleLowerCase('es') !== no) return a
  }
  return `Drago ${1 + Math.floor(Math.random() * 99)}`
}

/** Alias válido: sin espacios en los extremos y de 1 a 20 caracteres. Devuelve el alias limpio o null. */
export function limpiarAlias(alias: string): string | null {
  const a = alias.trim()
  const n = [...a].length
  return n >= 1 && n <= MAX_ALIAS ? a : null
}

export type ResultadoAlias = { ok: true } | { ok: false; motivo: 'repetido' | 'invalido' | 'red' }
/** Inserta el alias en `pasajeros`. 23505 = ya existe (sin distinguir mayúsculas). Sin cliente → 'red'. */
export async function registrarAlias(alias: string): Promise<ResultadoAlias> {
  const a = limpiarAlias(alias)
  if (!a) return { ok: false, motivo: 'invalido' }
  if (!cliente) return { ok: false, motivo: 'red' }
  try {
    const { error, status } = await cliente.from('pasajeros').insert({ alias: a })
    if (!error) {
      setConexion('vivo')
      return { ok: true }
    }
    if (error.code === '23505') return { ok: false, motivo: 'repetido' }
    if (error.code === '23514' || error.code === '22001') return { ok: false, motivo: 'invalido' } // check o longitud
    if (esErrorRed(error, status)) setConexion('sin-conexion')
    console.warn('[vivo] registrarAlias', error)
    return { ok: false, motivo: 'red' }
  } catch (e) {
    setConexion('sin-conexion')
    console.warn('[vivo] registrarAlias', e)
    return { ok: false, motivo: 'red' }
  }
}

// ---------------------------------------------------------------- insertar pedido
/** Tamaño máximo del payload (la tabla exige menos de 20 KB). */
export const MAX_PAYLOAD_BYTES = 20 * 1024 - 256
export type MotivoInsercion = 'sin-cliente' | 'demasiado-grande' | 'red' | 'alias' | 'rechazado'
export type ResultadoInsercion = { ok: true; numero: number } | { ok: false; motivo: MotivoInsercion }

const ESPERAS_REINTENTO = [500, 1200, 2500] // 4 intentos en total

/**
 * Inserta un pedido y devuelve su `numero` (lo genera la base de datos).
 *  - Fallo de red: reintenta con backoff y el mismo client_key (la tabla no admite duplicados).
 *  - 23505 (client_key ya insertado en un intento anterior): lee esa fila y devuelve su numero.
 *  - 23503 (el alias ya no existe porque se vació la demo): vuelve a registrar el alias y reintenta una vez.
 */
export async function insertarPedido(input: { clientKey: string; alias: string; payload: PayloadPedido }): Promise<ResultadoInsercion> {
  if (!cliente) return { ok: false, motivo: 'sin-cliente' }
  const sb = cliente
  const alias = limpiarAlias(input.alias)
  if (!alias) return { ok: false, motivo: 'alias' }
  if (new TextEncoder().encode(JSON.stringify(input.payload)).length > MAX_PAYLOAD_BYTES) return { ok: false, motivo: 'demasiado-grande' }
  const fila = { client_key: input.clientKey, alias, payload: input.payload }

  const leerExistente = async (): Promise<ResultadoInsercion> => {
    const { data, error } = await sb.from('pedidos').select('numero').eq('client_key', input.clientKey).maybeSingle()
    if (error || !data) return { ok: false, motivo: error && esErrorRed(error) ? 'red' : 'rechazado' }
    return { ok: true, numero: Number((data as { numero: number }).numero) }
  }

  let aliasReintentado = false
  for (let intento = 0; intento <= ESPERAS_REINTENTO.length; intento++) {
    try {
      const { data, error, status } = await sb.from('pedidos').insert(fila).select('numero').single()
      if (!error && data) {
        setConexion('vivo')
        return { ok: true, numero: Number((data as { numero: number }).numero) }
      }
      if (error?.code === '23505') return await leerExistente()
      if (error?.code === '23503' && !aliasReintentado) {
        aliasReintentado = true
        const r = await registrarAlias(alias)
        if (!r.ok && r.motivo !== 'repetido') return { ok: false, motivo: r.motivo === 'red' ? 'red' : 'alias' }
        intento-- // el reintento por alias no gasta un intento de red
        continue
      }
      if (!esErrorRed(error, status)) {
        console.warn('[vivo] insertarPedido rechazado', error)
        return { ok: false, motivo: error?.code === '23503' ? 'alias' : 'rechazado' }
      }
      console.warn('[vivo] insertarPedido: fallo de red, reintento', intento + 1, error)
    } catch (e) {
      console.warn('[vivo] insertarPedido: excepción, reintento', intento + 1, e)
    }
    if (intento < ESPERAS_REINTENTO.length) await espera(ESPERAS_REINTENTO[intento])
  }
  setConexion('sin-conexion')
  return { ok: false, motivo: 'red' }
}

// ---------------------------------------------------------------- store de pedidos en vivo (barra, manager y página Demo Day)
let filas: FilaPedido[] = []
const subsFilas = new Set<() => void>()
const mismaFila = (a: FilaPedido, b: FilaPedido) =>
  a.numero === b.numero && a.client_key === b.client_key && a.estado === b.estado && a.oculto === b.oculto && a.actualizado_en === b.actualizado_en
function ponerFilas(nuevas: FilaPedido[]) {
  if (nuevas.length === filas.length && nuevas.every((f, i) => mismaFila(f, filas[i]))) return // recarga sin cambios: no se avisa
  filas = nuevas
  subsFilas.forEach((f) => f())
}
/** Se suscribe (fuera de React) a los cambios del store en vivo. Devuelve la función para darse de baja. */
export function alCambiarPedidosVivo(cb: () => void): () => void {
  subsFilas.add(cb)
  return () => {
    subsFilas.delete(cb)
  }
}
let ultimaCarga = 0
/**
 * Momento (ms locales) en que EMPEZÓ la última recarga completa que fue bien en este documento (0 si aún no hubo ninguna).
 * Un pedido que no está en el store en vivo y se integró antes de ese momento ya no existe en Supabase (p. ej. tras vaciar la demo).
 */
export const ultimaCargaCompleta = () => ultimaCarga
/** numero → ms locales en que llegó por tiempo real (para no perderlo si llega mientras hay una recarga en curso). */
const recibidas = new Map<number, number>()
export const getPedidosVivo = () => filas
/** Todas las filas de `pedidos` (también las ocultas: filtra `!oculto` al proyectar), ordenadas por numero. */
export function usePedidosVivo(): FilaPedido[] {
  return useSyncExternalStore(
    (f) => {
      subsFilas.add(f)
      return () => {
        subsFilas.delete(f)
      }
    },
    () => filas,
    () => filas,
  )
}

/** Integra una fila por numero (si la que tenemos es más reciente, se queda la nuestra). */
function integrar(lista: FilaPedido[], f: FilaPedido): FilaPedido[] {
  const fila = normalizarFila(f)
  const i = lista.findIndex((x) => x.numero === fila.numero)
  if (i < 0) return [...lista, fila].sort((a, b) => a.numero - b.numero)
  if (lista[i].actualizado_en && fila.actualizado_en && lista[i].actualizado_en > fila.actualizado_en) return lista
  return lista.map((x, k) => (k === i ? fila : x))
}

let cargando: Promise<void> | null = null
/** ms locales del último vaciado conocido (para descartar una recarga que empezó antes). */
let ultimoVaciado = 0
/**
 * Carga inicial (o recarga) de todos los pedidos. Conserva los que llegaron por tiempo real mientras se cargaba
 * (por la hora local de llegada, no por `creado_en`, para no depender del desfase de reloj con el servidor).
 * Lo que no viene en la carga y no acaba de llegar por tiempo real se descarta (p. ej. tras vaciar la demo desde otro documento o dispositivo).
 * Si ya hay una recarga en curso, devuelve esa.
 */
function cargarTodo(): Promise<void> {
  if (!cliente) return Promise.resolve()
  if (cargando) return cargando
  const sb = cliente
  cargando = (async () => {
    const inicio = Date.now()
    try {
      const { data, error } = await sb.from('pedidos').select('*').order('numero', { ascending: true })
      if (error) throw error
      if (inicio <= ultimoVaciado) return // la demo se vació mientras se cargaba: esta respuesta puede traer pedidos ya borrados
      const cargadas = ((data ?? []) as FilaPedido[]).map(normalizarFila)
      const nums = new Set(cargadas.map((f) => f.numero))
      let lista = cargadas
      for (const f of filas) {
        if (nums.has(f.numero)) lista = integrar(lista, f) // la más reciente gana
        else if ((recibidas.get(f.numero) ?? 0) >= inicio - 2000) lista = integrar(lista, f)
      }
      for (const [n, t] of recibidas) if (t < inicio - 60000) recibidas.delete(n)
      ultimaCarga = inicio
      ultimaCargaOk = Date.now()
      ponerFilas(lista)
      setConexion('vivo')
    } catch (e) {
      console.warn('[vivo] carga de pedidos', e)
      setConexion('sin-conexion')
    }
  })().finally(() => {
    cargando = null
  })
  return cargando
}

let refs = 0
let canalVivo: RealtimeChannel | null = null
let recargaVivo: number | null = null
const RECARGA_PANEL_MS = 5000
const RECARGA_PASAJERO_MS = 6000
const recargarSiVisible = () => {
  if (document.visibilityState === 'visible') void cargarTodo()
}
const recargarYa = () => void cargarTodo()

/**
 * Conecta el store en vivo: carga inicial + canal realtime (INSERT y UPDATE de public.pedidos) + recarga completa
 * cada 5 s, al recuperar el foco o la visibilidad y al volver `online` (el canal a veces no entrega el primer evento).
 * Idempotente con contador de referencias: cada llamada devuelve su función de desconexión; el canal, el intervalo
 * y los listeners se quitan cuando se desconecta la última. Al (re)suscribirse el canal, vuelve a cargar.
 * Sin cliente no hace nada (ni intervalos ni listeners).
 */
export function conectarVivo(): () => void {
  if (!cliente) return () => {}
  const sb = cliente
  refs++
  if (refs === 1) {
    void cargarTodo()
    const alCambio = (p: { new: unknown }) => {
      const f = p.new as FilaPedido
      if (f && f.numero !== undefined) {
        recibidas.set(Number(f.numero), Date.now())
        ponerFilas(integrar(filas, f))
      }
    }
    canalVivo = sb
      .channel('pedidos-vivo')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pedidos' }, alCambio)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pedidos' }, alCambio)
      .subscribe((estado) => {
        if (estado === 'SUBSCRIBED') void cargarTodo() // también al reconectar: recupera lo perdido
        else if (estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT') errorCanal()
      })
    recargaVivo = window.setInterval(recargarYa, RECARGA_PANEL_MS)
    document.addEventListener('visibilitychange', recargarSiVisible)
    window.addEventListener('focus', recargarYa)
    window.addEventListener('online', recargarYa)
  }
  let hecho = false
  return () => {
    if (hecho) return
    hecho = true
    refs--
    if (refs > 0) return
    if (canalVivo) {
      void sb.removeChannel(canalVivo)
      canalVivo = null
    }
    if (recargaVivo !== null) window.clearInterval(recargaVivo)
    recargaVivo = null
    document.removeEventListener('visibilitychange', recargarSiVisible)
    window.removeEventListener('focus', recargarYa)
    window.removeEventListener('online', recargarYa)
  }
}

/**
 * Para el pasajero: avisa de cada fila de SUS pedidos (filtrados por alias en el cliente), primero las existentes
 * (carga inicial y al reconectar) y luego cada INSERT/UPDATE en tiempo real. Devuelve la función para darse de baja.
 * No toca el store de Demo Day. Sin cliente no hace nada.
 */
export function suscribirMisPedidos(alias: string, cb: (fila: FilaPedido) => void): () => void {
  const a = limpiarAlias(alias)
  if (!cliente || !a) return () => {}
  const sb = cliente
  let activo = true
  const cargar = async () => {
    try {
      const { data, error } = await sb.from('pedidos').select('*').eq('alias', a).order('numero', { ascending: true })
      if (error) throw error
      if (activo) ((data ?? []) as FilaPedido[]).forEach((f) => cb(normalizarFila(f)))
      ultimaCargaOk = Date.now()
      setConexion('vivo')
    } catch (e) {
      console.warn('[vivo] carga de mis pedidos', e)
      setConexion('sin-conexion')
    }
  }
  // se filtra por alias aquí y no en el canal: los alias llevan espacios y tildes («Lagarto tizón 7»), y el volumen de la demo es mínimo
  const alCambio = (p: { new: unknown }) => {
    const f = p.new as FilaPedido
    if (activo && f && f.numero !== undefined && f.alias === a) cb(normalizarFila(f))
  }
  const canal = sb
    .channel(`mis-pedidos-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'pedidos' }, alCambio)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pedidos' }, alCambio)
    .subscribe((estado) => {
      if (estado === 'SUBSCRIBED') void cargar()
      else if (estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT') errorCanal()
    })
  void cargar()
  // recarga de respaldo: cada 6 s y al volver a la pestaña (el canal puede perder eventos)
  let enCurso = false
  const recargar = () => {
    if (!activo || enCurso) return
    enCurso = true
    void cargar().finally(() => {
      enCurso = false
    })
  }
  const alVolver = () => {
    if (document.visibilityState === 'visible') recargar()
  }
  const intervalo = window.setInterval(recargar, RECARGA_PASAJERO_MS)
  document.addEventListener('visibilitychange', alVolver)
  return () => {
    activo = false
    window.clearInterval(intervalo)
    document.removeEventListener('visibilitychange', alVolver)
    void sb.removeChannel(canal)
  }
}

// ---------------------------------------------------------------- escrituras desde el panel
export type ResultadoEscritura = { ok: true } | { ok: false; error: string }
const SIN_CONEXION = 'Sin conexión con Supabase'

/** Update de una sola columna con actualización optimista del store en vivo y rollback si falla. */
async function actualizarColumna(numero: number, cambio: Partial<Pick<FilaPedido, 'estado' | 'oculto'>>): Promise<ResultadoEscritura> {
  if (!cliente) return { ok: false, error: SIN_CONEXION }
  const previa = filas.find((f) => f.numero === numero)
  const optimista = previa ? { ...previa, ...cambio } : undefined
  if (optimista) ponerFilas(filas.map((f) => (f.numero === numero ? optimista : f)))
  const deshacer = () => {
    if (previa) ponerFilas(filas.map((f) => (f === optimista ? previa : f)))
  }
  try {
    const { error, status } = await cliente.from('pedidos').update(cambio).eq('numero', numero)
    if (error) {
      deshacer()
      if (esErrorRed(error, status)) setConexion('sin-conexion')
      console.warn('[vivo] update', cambio, error)
      return { ok: false, error: esErrorRed(error, status) ? SIN_CONEXION : error.message || 'No se pudo guardar' }
    }
    setConexion('vivo')
    return { ok: true }
  } catch (e) {
    deshacer()
    setConexion('sin-conexion')
    console.warn('[vivo] update', cambio, e)
    return { ok: false, error: SIN_CONEXION }
  }
}

/** Cambia el estado de un pedido en vivo (escribe solo la columna `estado`). */
export const setEstado = (numero: number, estado: EstadoPedido) => actualizarColumna(numero, { estado })
/** Oculta un pedido en vivo (moderación): `oculto = true`. Las vistas proyectadas deben filtrar los ocultos. */
export const ocultar = (numero: number) => actualizarColumna(numero, { oculto: true })

// ---------------------------------------------------------------- aviso de vaciado (también entre documentos del mismo navegador)
const subsVaciado = new Set<() => void>()
const canalVaciado: BroadcastChannel | null = cliente && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('fredonboard-vivo') : null
function vaciadoLocal() {
  ultimoVaciado = Date.now()
  recibidas.clear()
  ponerFilas([])
  subsVaciado.forEach((f) => {
    try {
      f()
    } catch (e) {
      console.warn('[vivo] alVaciar', e)
    }
  })
}
canalVaciado?.addEventListener('message', (e) => {
  if (e.data?.type === 'vaciado') vaciadoLocal()
})
/**
 * Avisa cuando se vacía la demo con éxito (`reiniciarDemo`), tanto si se vació en este documento como en otro del mismo
 * navegador (los iframes de barra y manager, otra pestaña). En otros dispositivos se nota en la siguiente recarga completa.
 * store.ts ya se registra aquí para quitar de ProtoState los pedidos en vivo. Devuelve la función para darse de baja.
 */
export function alVaciar(cb: () => void): () => void {
  subsVaciado.add(cb)
  return () => {
    subsVaciado.delete(cb)
  }
}

/** Fallo de red (sin status, 0 o 5xx), frente a un error de la base de datos (4xx con mensaje). */
const esFalloDeRed = (status: number | undefined) => !status || status >= 500

/** Vacía la demo (RPC `reiniciar_demo`): borra pedidos y alias. Devuelve el resultado ya en palabras. */
export async function reiniciarDemo(pin: string): Promise<{ ok: boolean; mensaje: string }> {
  if (!cliente) return { ok: false, mensaje: SIN_CONEXION }
  try {
    const { data, error, status } = await cliente.rpc('reiniciar_demo', { pin })
    if (error) {
      console.warn('[vivo] reiniciarDemo', status, error)
      if (!esFalloDeRed(status) && error.message) return { ok: false, mensaje: `Error de Supabase: ${error.message}` }
      setConexion('sin-conexion')
      return { ok: false, mensaje: SIN_CONEXION }
    }
    const r = String(data ?? '')
    const m = /^ok:(\d+)$/.exec(r)
    if (m) {
      vaciadoLocal()
      canalVaciado?.postMessage({ type: 'vaciado' })
      setConexion('vivo')
      const n = Number(m[1])
      return { ok: true, mensaje: `Demo vaciada: ${n} ${n === 1 ? 'pedido' : 'pedidos'}` }
    }
    if (r === 'pin_incorrecto') return { ok: false, mensaje: 'PIN incorrecto' }
    if (r === 'bloqueado') return { ok: false, mensaje: 'Bloqueado 10 minutos' }
    if (r === 'sin_pin') return { ok: false, mensaje: 'No hay PIN configurado' }
    return { ok: false, mensaje: `Respuesta inesperada: ${r}` }
  } catch (e) {
    console.warn('[vivo] reiniciarDemo', e)
    setConexion('sin-conexion')
    return { ok: false, mensaje: SIN_CONEXION }
  }
}
