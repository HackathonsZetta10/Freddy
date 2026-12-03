// Calendario del piloto (diapositiva del piloto, página Piloto y KPIs de marketing). Todas las fechas se calculan
// a partir de INICIO_PILOTO: para moverlo basta con cambiar esa constante (debe ser un lunes).
// Estructura (la misma que src/pages/Piloto.tsx y src/pages/Implementacion.tsx):
//   · Preparación + línea base: 2 semanas. Se instala el conector de Ágora, el servidor y las tablets y se forma a la
//     barra; a la vez se mide cómo está hoy, sin FredOnBoard (espera en barra y venta por pasajero en ambos buques).
//   · Servicio: 4 semanas con FredOnBoard en el Bajamar; el Bañaderos sigue sin él (grupo de control).
//   · Análisis: de lunes a viernes de la semana siguiente; el viernes es la reunión de decisión.

export const INICIO_PILOTO = '2027-01-04'

/** Semanas de preparación + línea base y semanas de servicio. */
export const SEMANAS_PREP = 2
export const SEMANAS_SERVICIO = 4
/** Días laborables de la semana de análisis (lunes a viernes). */
const DIAS_ANALISIS = 5

const DIA_MS = 86_400_000
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
export const CABECERA_SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

export type FaseId = 'prep' | 'servicio' | 'analisis'
export type Fase = { id: FaseId; nombre: string; detalle: string; servicio: boolean; desde: Date; hasta: Date }
export type Hito = { id: 'inicio' | 'servicio' | 'decision'; corto: string; largo: string; fecha: Date }

/** Fecha en UTC (medianoche) para que los cambios de hora no muevan los días. */
export const fechaUTC = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d))
}
export const masDias = (f: Date, n: number) => new Date(f.getTime() + n * DIA_MS)
/** Día de la semana con lunes = 0 … domingo = 6. */
export const diaLunes = (f: Date) => (f.getUTCDay() + 6) % 7
export const mismoDia = (a: Date, b: Date) => a.getTime() === b.getTime()

export const inicio = fechaUTC(INICIO_PILOTO)
if (diaLunes(inicio) !== 0) console.warn(`INICIO_PILOTO (${INICIO_PILOTO}) no es lunes: el calendario del piloto quedará desplazado.`)

/** Lunes de la semana n del calendario del piloto (n = 0 es la semana del arranque). */
export const lunesSemana = (n: number) => masDias(inicio, n * 7)
/** Lunes de la semana n de servicio (n = 1 … SEMANAS_SERVICIO). */
export const lunesServicio = (n: number) => lunesSemana(SEMANAS_PREP + n - 1)

/** Primer día con servicio */
export const inicioServicio = lunesServicio(1)
/** Lunes de la semana de análisis */
const inicioAnalisis = lunesSemana(SEMANAS_PREP + SEMANAS_SERVICIO)

export const FASES: Fase[] = [
  {
    id: 'prep',
    nombre: 'Preparación + línea base',
    detalle: 'se mide el «hoy», sin FredOnBoard',
    servicio: false,
    desde: inicio,
    hasta: masDias(inicioServicio, -1),
  },
  {
    id: 'servicio',
    nombre: 'Servicio',
    detalle: 'con FredOnBoard en el Bajamar',
    servicio: true,
    desde: inicioServicio,
    hasta: masDias(inicioAnalisis, -1),
  },
  {
    id: 'analisis',
    nombre: 'Análisis',
    detalle: 'frente a la línea base y al control',
    servicio: false,
    desde: inicioAnalisis,
    hasta: masDias(inicioAnalisis, DIAS_ANALISIS - 1),
  },
]

/** Las 3 fechas clave del piloto */
export const HITOS: Hito[] = [
  { id: 'inicio', corto: 'Inicio', largo: 'Arranque', fecha: inicio },
  { id: 'servicio', corto: 'Servicio', largo: 'Primer día con servicio', fecha: inicioServicio },
  // Reunión de decisión: viernes de la semana de análisis
  { id: 'decision', corto: 'Decisión', largo: 'Decisión', fecha: masDias(inicioAnalisis, DIAS_ANALISIS - 1) },
]

export const finPiloto = FASES[FASES.length - 1].hasta

export const faseDe = (f: Date) => FASES.find((x) => f >= x.desde && f <= x.hasta)
export const hitoDe = (f: Date) => HITOS.find((h) => mismoDia(h.fecha, f))

/** «lun 4 ene» */
export const fechaCorta = (f: Date) => `${DIAS_CORTOS[f.getUTCDay()]} ${f.getUTCDate()} ${MESES_CORTOS[f.getUTCMonth()]}`
const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
/** «lunes 4 de enero de 2027» */
export const fechaCompleta = (f: Date) => `${DIAS_LARGOS[f.getUTCDay()]} ${fechaLarga(f)} de ${f.getUTCFullYear()}`
/** «4 de enero» */
export const fechaLarga = (f: Date) => `${f.getUTCDate()} de ${MESES[f.getUTCMonth()]}`
/** «4–10 ene» o «25 ene–7 feb» */
export const rango = (a: Date, b: Date) =>
  a.getUTCMonth() === b.getUTCMonth()
    ? `${a.getUTCDate()}–${b.getUTCDate()} ${MESES_CORTOS[b.getUTCMonth()]}`
    : `${a.getUTCDate()} ${MESES_CORTOS[a.getUTCMonth()]}–${b.getUTCDate()} ${MESES_CORTOS[b.getUTCMonth()]}`

export type Mes = { anio: number; mes: number; semanas: (Date | null)[][] }

/** Meses que cubre el piloto, cada uno como rejilla de lunes a domingo (null = día de otro mes). */
export const MESES_PILOTO: Mes[] = (() => {
  const out: Mes[] = []
  let a = inicio.getUTCFullYear()
  let m = inicio.getUTCMonth()
  while (Date.UTC(a, m, 1) <= finPiloto.getTime()) {
    const dias = new Date(Date.UTC(a, m + 1, 0)).getUTCDate()
    const celdas: (Date | null)[] = Array(diaLunes(new Date(Date.UTC(a, m, 1)))).fill(null)
    for (let d = 1; d <= dias; d++) celdas.push(new Date(Date.UTC(a, m, d)))
    while (celdas.length % 7) celdas.push(null)
    const semanas: (Date | null)[][] = []
    for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7))
    out.push({ anio: a, mes: m, semanas })
    m++
    if (m > 11) {
      m = 0
      a++
    }
  }
  return out
})()
