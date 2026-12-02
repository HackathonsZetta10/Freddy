// Calendario del piloto para la diapositiva 12. Todas las fechas se calculan a partir de INICIO_PILOTO:
// para moverlo basta con cambiar esa constante (debe ser un lunes).
// La estructura de semanas sigue SEMANAS_PLAN de src/pages/Piloto.tsx: semana 0 de preparación,
// semanas 1-2 de línea base sin servicio, semana 3 de despliegue, 4 de ajuste, 5 de servicio estable
// y 6 de decisión (reunión con Fred. Olsen al final de esa semana).

export const INICIO_PILOTO = '2027-01-04'

const DIA_MS = 86_400_000
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
export const CABECERA_SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

export type FaseId = 'prep' | 'base' | 'despliegue' | 'ajuste' | 'estable' | 'decision'
export type Fase = { id: FaseId; nombre: string; semanas: [number, number]; servicio: boolean; desde: Date; hasta: Date }
export type Hito = { id: 'inicio' | 'servicio' | 'decision'; corto: string; largo: string; fecha: Date }

/** Fases del piloto en semanas (0 = semana de preparación), tal como las define Piloto.tsx. */
const ESTRUCTURA: { id: FaseId; nombre: string; semanas: [number, number]; servicio: boolean }[] = [
  { id: 'prep', nombre: 'Preparación', semanas: [0, 0], servicio: false },
  { id: 'base', nombre: 'Línea base, sin servicio', semanas: [1, 2], servicio: false },
  { id: 'despliegue', nombre: 'Despliegue', semanas: [3, 3], servicio: true },
  { id: 'ajuste', nombre: 'Ajuste', semanas: [4, 4], servicio: true },
  { id: 'estable', nombre: 'Servicio estable', semanas: [5, 5], servicio: true },
  { id: 'decision', nombre: 'Decisión', semanas: [6, 6], servicio: true },
]

/** Fecha en UTC (medianoche) para que los cambios de hora no muevan los días. */
export const fechaUTC = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d))
}
const masDias = (f: Date, n: number) => new Date(f.getTime() + n * DIA_MS)
/** Día de la semana con lunes = 0 … domingo = 6. */
export const diaLunes = (f: Date) => (f.getUTCDay() + 6) % 7
export const mismoDia = (a: Date, b: Date) => a.getTime() === b.getTime()

export const inicio = fechaUTC(INICIO_PILOTO)
if (diaLunes(inicio) !== 0) console.warn(`INICIO_PILOTO (${INICIO_PILOTO}) no es lunes: el calendario de la diapositiva 12 quedará desplazado.`)

/** Primer día (lunes) de la semana n del piloto. */
const lunesSemana = (n: number) => masDias(inicio, n * 7)

export const FASES: Fase[] = ESTRUCTURA.map((f) => ({ ...f, desde: lunesSemana(f.semanas[0]), hasta: masDias(lunesSemana(f.semanas[1]), 6) }))

export const HITOS: Hito[] = [
  { id: 'inicio', corto: 'Inicio', largo: 'Arranque (semana 0)', fecha: inicio },
  { id: 'servicio', corto: 'Servicio', largo: 'Primer día con servicio', fecha: lunesSemana(3) },
  // Reunión de decisión: viernes de la semana 6 (lunes + 4 días)
  { id: 'decision', corto: 'Decisión', largo: 'Reunión de decisión', fecha: masDias(lunesSemana(6), 4) },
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
