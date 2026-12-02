// Menú principal de la web: cuatro grupos con sus enlaces. Lo usan la cabecera (App.tsx) y la portada (Hub.tsx).
export type NavItem = {
  to: string
  titulo: string
  /** Una línea breve bajo el título en el desplegable */
  desc: string
}

export type NavGrupo = {
  id: 'producto' | 'evidencia' | 'negocio' | 'lanzamiento'
  titulo: string
  /** Frase corta para la portada */
  resumen: string
  items: NavItem[]
  /** Rutas (y sus subrutas) que marcan el grupo como activo */
  rutas: string[]
  /** Ids de ENTREGABLES que se muestran en la portada dentro de este grupo */
  entregables: string[]
}

export const NAV_GRUPOS: NavGrupo[] = [
  {
    id: 'producto',
    titulo: 'Producto',
    resumen: 'Qué es FredOnBoard y cómo funciona.',
    items: [
      { to: '/prototipo', titulo: 'Prototipo', desc: 'Web del pasajero, tablet de barra y panel del manager' },
      { to: '/journey', titulo: 'User journey', desc: 'El viaje antes, durante y después, en tres perfiles' },
      { to: '/stack', titulo: 'Stack y fiabilidad', desc: 'Arquitectura local-first, sin internet e integrada con Ágora' },
    ],
    rutas: ['/prototipo', '/journey', '/stack'],
    entregables: ['prototipo', 'journey'],
  },
  {
    id: 'evidencia',
    titulo: 'Evidencia',
    resumen: 'En qué datos y referentes se apoya.',
    items: [
      { to: '/benchmark', titulo: 'Benchmark', desc: 'Resumen de navieras y referentes de Click & Collect' },
      { to: '/datos', titulo: 'Datos Bajamar', desc: 'Qué dicen las ventas actuales del Bajamar Express' },
      { to: '/benchmark/A', titulo: 'A · Navieras', desc: 'Fred. Olsen frente a navieras de Canarias y Europa' },
      { to: '/benchmark/B', titulo: 'B · Click & Collect', desc: 'Quién resuelve ya pedir y recoger sin colas' },
      { to: '/ranking', titulo: 'Ranking y radar', desc: 'Puntuación ponderada por criterios' },
      { to: '/retos', titulo: 'Del benchmark a la solución', desc: 'Cada cuestión del reto, con su decisión de diseño' },
      { to: '/simulador', titulo: 'Simulador', desc: 'Impacto estimado con supuestos explícitos' },
      { to: '/metodologia', titulo: 'Metodología', desc: 'Cómo se hizo: verticales y fuentes' },
    ],
    rutas: ['/benchmark', '/datos', '/ranking', '/retos', '/simulador', '/metodologia'],
    entregables: ['benchmark'],
  },
  {
    id: 'negocio',
    titulo: 'Negocio',
    resumen: 'Cómo se implanta, se prueba y se escala.',
    items: [
      { to: '/implementacion', titulo: 'Plan de implementación', desc: 'Fases, recursos, costes y beneficios' },
      { to: '/piloto', titulo: 'Piloto (PoC)', desc: 'Seis semanas en el Bajamar Express con grupo de control' },
      { to: '/futuro', titulo: 'Futuro', desc: 'Hoja de ruta después del piloto' },
    ],
    rutas: ['/implementacion', '/piloto', '/futuro'],
    entregables: ['implementacion', 'piloto'],
  },
  {
    id: 'lanzamiento',
    titulo: 'Lanzamiento',
    resumen: 'Cómo llega al pasajero y quién lo hace.',
    items: [
      { to: '/comunicacion', titulo: 'Plan de comunicación', desc: 'Cómo dar a conocer FredOnBoard al pasajero' },
      { to: '/?s=equipo', titulo: 'Equipo', desc: 'Quién está detrás de FredOnBoard' },
    ],
    rutas: ['/comunicacion'],
    entregables: ['comunicacion'],
  },
]

/** ¿La ruta pertenece a alguna de estas rutas base (o a sus subrutas)? */
export const enRutas = (pathname: string, rutas: string[]) => rutas.some((p) => pathname === p || pathname.startsWith(p + '/'))
