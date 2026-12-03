// Índice curado del buscador de la cabecera (Ctrl+K).
// Cada entrada lleva a una página y a una sección concreta: la navegación es `#/<ruta>?s=<seccion>`
// (y `&t=<pestana>` si la sección vive dentro de una pestaña que hay que abrir antes).
// Regla: los resúmenes son fieles al contenido de la web; si citan una cifra, la cifra aparece tal cual en el código.
import { FAQ, type Categoria } from './faq'

export type Entrada = {
  ruta: string
  /** id del ancla en la página */
  seccion: string
  /** id del botón de pestaña que hay que pulsar antes de buscar la sección (Comunicación, Journey) */
  pestana?: string
  /** Grupo y página, legibles: «Negocio › Plan de implementación» */
  pagina: string
  titulo: string
  resumen: string
  claves: string[]
  /** 'faq': pregunta frecuente que apunta a la sección donde se trata el tema */
  tipo?: 'seccion' | 'faq'
}

/** Nombre legible de cada ruta (mismos grupos que el menú de la cabecera). */
export const PAGINAS: Record<string, string> = {
  '/': 'Inicio',
  '/prototipo': 'Producto › Prototipo',
  '/journey': 'Producto › User journey',
  '/stack': 'Producto › Stack y fiabilidad',
  '/benchmark': 'Evidencia › Benchmark',
  '/datos': 'Evidencia › Datos Bajamar',
  '/benchmark/A': 'Evidencia › A · Navieras',
  '/benchmark/B': 'Evidencia › B · Click & Collect',
  '/ranking': 'Evidencia › Ranking y radar',
  '/retos': 'Evidencia › Del benchmark a la solución',
  '/simulador': 'Evidencia › Simulador',
  '/metodologia': 'Evidencia › Metodología',
  '/implementacion': 'Negocio › Plan de implementación',
  '/piloto': 'Negocio › Piloto (PoC)',
  '/futuro': 'Negocio › Futuro',
  '/comunicacion': 'Lanzamiento › Plan de comunicación',
}

const e = (ruta: string, seccion: string, titulo: string, resumen: string, claves: string, extra: { pestana?: string; pagina?: string } = {}): Entrada => ({
  ruta,
  seccion,
  pestana: extra.pestana,
  pagina: extra.pagina ?? PAGINAS[ruta] ?? ruta,
  titulo,
  resumen,
  claves: claves
    .split(',')
    .map((c) => c.trim())
    .filter(Boolean),
  tipo: 'seccion',
})

const BASE = { pestana: 'pestana-base' }
const PAX = { pestana: 'perfil-pasajero' }
const BARRA = { pestana: 'perfil-barra' }
const MANAGER = { pestana: 'perfil-manager' }

/* ------------------------------------------------------------------ secciones */

const SECCIONES: Entrada[] = [
  // ---------------------------------------------------------------- Inicio
  e('/', 'equipo', 'Conoce al equipo', 'Somos Shiro, talento canario en Zetta10: coordinación, datos e IA, desarrollo fullstack y dos estudiantes de Ingeniería Informática de la Universidad de La Laguna.', 'equipo, shiro, quiénes somos, integrantes, autores, team, zetta10, talento canario, github, linkedin, contacto, personas', { pagina: 'Lanzamiento › Equipo' }),

  // ---------------------------------------------------------------- Implementación
  e('/implementacion', 'en-un-vistazo', 'Plan de implementación en un vistazo', 'Seis bloques que resumen la propuesta: ideas y oportunidades, solución, propuesta de valor, actores clave, tres hitos y el primer paso realista.', 'resumen, lienzo, canvas, vistazo, overview, propuesta de valor, actores, stakeholders, hitos, solución, qué es fredonboard, elevator pitch'),
  e('/implementacion', 'hoja-de-ruta', 'Hoja de ruta por fases', 'Cuatro fases, de la preparación al escalado. Cada fase termina con una decisión: seguir, ajustar o parar. Las duraciones son estimaciones del equipo.', 'fases, calendario, cronograma, plazos, timeline, roadmap, cuándo, duración, etapas, hitos, planning, gantt, fechas'),
  e('/implementacion', 'fase-0', 'Fase 0 · Preparación + línea base', '2 semanas en paralelo: se instalan el conector de Ágora, el servidor y las tablets y se forma a la barra, y a la vez se mide la línea base (cómo está hoy, sin FredOnBoard) en el Bajamar y en el Bañaderos.', 'fase 0, preparación, primer paso, semana 0, dos semanas, arranque, kick-off, línea base, empezar, requisitos, qué hace falta'),
  e('/implementacion', 'fase-1', 'Fase 1 · Piloto MVP en el Bajamar Express', '4 semanas de servicio y 1 de análisis con la decisión: web sin cuenta, tablet de barra con franjas y QR, conector Ágora activo y panel de manager con KPIs.', 'fase 1, mvp, piloto, bajamar, lanzamiento, primera versión, servicio, análisis, decisión'),
  e('/implementacion', 'fase-2', 'Fase 2 · Pagos y Fred. Olsen Plus', '2–3 meses: pasarela de pago tokenizada con Apple Pay y Google Pay, Plus Points en el pedido y conciliación con el cierre Z de Ágora.', 'fase 2, pagos, plus, plus points, fidelización, apple pay, google pay, tarjeta, pasarela, loyalty, devoluciones, banco'),
  e('/implementacion', 'fase-3', 'Fase 3 · Escalado a la flota y dentro de On Board Club', '6–12 meses, por oleadas de buques: Bañaderos Express y resto de alta velocidad; después, ferry convencional y miniferris, con panel de flota.', 'fase 3, escalado, flota, oleadas, expansión, más barcos, rollout, scale, resto de buques, on board club, erp, todos los barcos'),
  e('/implementacion', 'recursos', 'Recursos y condiciones', 'Lo que hace falta para implantar el servicio: hardware, personas, conectividad, integraciones, formación y legales, con los supuestos a validar con Fred. Olsen.', 'recursos, necesidades, requisitos, condiciones, qué hace falta, supuestos, dotación'),
  e('/implementacion', 'recurso-box', 'Hardware a bordo', 'Una tablet resistente por cafetería, red local con portal cautivo y un mini PC industrial que sirve la web sin internet. Sin impresora: el pedido y el recibo son digitales.', 'hardware, tablet, mini pc, servidor, equipos, dispositivos, pantalla, impresora, sai, punto de acceso, papel cero'),
  e('/implementacion', 'recurso-users', 'Personas, sin aumentar la dotación', 'La tripulación existente recibe el pedido ya cobrado en la tablet: el trabajo cambia de sitio, no se suma. Las franjas con tope y la pausa evitan los picos.', 'tripulación, personal, plantilla, dotación, recursos humanos, rrhh, carga de trabajo, camareros, empleados, staff, crew, personas, contratar, impacto en tripulación'),
  e('/implementacion', 'recurso-wifi', 'Conectividad', 'Servidor a bordo local-first: pedidos, stock y tablets funcionan por el wifi del barco aunque no haya internet. Starlink solo sincroniza con la nube.', 'conectividad, wifi, internet, starlink, offline, sin conexión, satélite, red, cobertura, local-first'),
  e('/implementacion', 'recurso-plug', 'Integraciones', 'Desde el piloto, Ágora por API HTTP/JSON: carta, precios, stock, ventas y cierre Z. La pasarela de pago y Fred. Olsen Plus llegan en la Fase 2.', 'integración, integraciones, ágora, tpv, caja, api, sistemas, pos, inventario, escandallo, listado de pasajeros, reservas'),
  e('/implementacion', 'recurso-wrench', 'Formación de la tripulación', 'Una sesión corta (≈ 30 min), una guía de una página junto a la tablet y acompañamiento de producto en los primeros viajes del piloto.', 'formación, training, curso, capacitación, aprendizaje, guía, onboarding, tripulación, personal'),
  e('/implementacion', 'recurso-shield', 'Legales y seguridad', 'RGPD: solo el localizador del billete, sin cuenta y con datos en la UE. Pasarela tokenizada: ningún dato de tarjeta pasa por nuestros servidores. Alérgenos, siempre desde la ficha oficial.', 'legal, rgpd, gdpr, privacidad, protección de datos, datos personales, seguridad, pci, alérgenos, cumplimiento, compliance, normativa, whatsapp, consentimiento'),
  e('/implementacion', 'modelo-de-negocio', 'Modelo de negocio', 'Estimación de costes, beneficios y potencial de ventas a partir de las ventas reales del Bajamar Express, con escenarios para ver cuándo sale a cuenta. Es una estimación, no una previsión.', 'roi, retorno, retorno de la inversión, inversión, rentabilidad, euro, euros, €, coste, costes, beneficio, payback, amortización, precio, margen, ingresos, ventas, business case, negocio, sale a cuenta, cuánto cuesta, dinero'),
  e('/implementacion', 'desglose-de-costes', 'Desglose de costes', 'Tres bloques editables (personas, herramientas de desarrollo e infraestructura); cada partida lleva su fuente pública o la etiqueta de supuesto. La tripulación no es un coste nuevo.', 'costes, presupuesto, budget, inversión, gasto, partidas, cuánto cuesta, precio, opex, capex, coste del piloto, contingencia, euros, €'),
  e('/implementacion', 'escenarios', 'Escenarios y payback', 'Elige Prudente, Base u Optimista o mueve los supuestos: margen bruto incremental, coste del primer año, payback y flujo acumulado a 36 meses.', 'payback, escenarios, prudente, optimista, base, flujo de caja, cash flow, amortización, recuperar la inversión, break even, punto de equilibrio, roi'),
  e('/implementacion', 'extrapolacion-flota', 'Extrapolación prudente a la flota', 'Ventas incrementales y resultado neto al añadir buques, con el coste de cada buque extra sacado del desglose de costes. Es un supuesto.', 'flota, escalado, más barcos, extrapolación, todos los buques, potencial, crecimiento, roi flota'),
  e('/implementacion', 'dato-real-o-supuesto', 'Qué es dato real y qué es supuesto', 'Cada cifra del modelo con su valor, si es dato real del reto, derivado o supuesto del equipo, y su fuente.', 'fuentes, supuestos, datos reales, hipótesis, transparencia, de dónde salen los datos, fiabilidad, facturación'),
  e('/implementacion', 'tarifas', 'De dónde salen las tarifas de las personas', 'Tarifa por hora a partir de salarios brutos medios publicados y supuestos de cotización y horas productivas al año.', 'tarifas, salarios, coste por hora, sueldos, desarrolladores, horas, indeed'),
  e('/implementacion', 'escalabilidad', 'Escalabilidad por tipo de travesía', 'El Bajamar Express es la plantilla; el resto de la flota se adapta cambiando la carta, los tiempos y el hardware, no el producto.', 'escalabilidad, escalar, flota, rutas, miniferri, ferry convencional, fast ferry, otros barcos, replicar, travesías, socios plus'),
  e('/implementacion', 'canario', 'Un plan con acento canario', 'Identidad local, sostenibilidad, talento canario y público joven forman parte de la implantación: «Elaborado en Canarias», papel cero y traspaso a un equipo local.', 'canario, canarias, producto canario, producto local, km0, sostenibilidad, talento, joven, identidad, elaborado en canarias, proveedores locales, papel cero, tarifa joven'),
  e('/implementacion', 'riesgos', 'Riesgos y mitigaciones', 'Wifi inestable, colas en la recogida, sobrecarga de la tripulación, agotados, pagos, Ágora no disponible, baja adopción o beneficio inferior al coste: cada riesgo con su mitigación y su fase.', 'riesgos, riesgo, mitigación, problemas, amenazas, qué puede salir mal, plan b, contingencia, fallos, risk, peligros'),

  // ---------------------------------------------------------------- Piloto
  e('/piloto', 'en-un-vistazo', 'El piloto en un vistazo', '6 semanas en el Bajamar Express (Santa Cruz – Agaete): 2 de preparación + línea base y 4 de servicio, y la decisión al final de la semana de análisis. Franja de mañana y una cafetería, con el Bañaderos Express como control, 2 tablets y 0 personas añadidas a la dotación.', 'piloto, duración, cuánto dura, poc, prueba, test, semanas, bajamar, cafetería, franja de mañana, ficha'),
  e('/piloto', 'hipotesis', 'Lo que medimos: las cuatro hipótesis', 'Adopción del móvil, espera en barra, venta por pasajero y carga de la tripulación, medidas durante el servicio frente a la línea base (cómo está hoy, medido antes del servicio) y frente al Bañaderos, con umbral de éxito y de parada.', 'hipótesis, lo que medimos, umbrales, éxito, criterios, validar, medir, kpi, kpis, línea base'),
  e('/piloto', 'h1', 'H1 · Adopción del móvil', 'No existe antes del servicio: se mide desde el primer día de servicio. Éxito: ≥ 5 % de los pasajeros piden por móvil en las semanas 3 y 4 de servicio. Parada: menos de 2 % en la semana 2 de servicio.', 'adopción, uso, usuarios, porcentaje, móvil, conversión, adoption'),
  e('/piloto', 'h2', 'H2 · Recogida sin nuevas colas', 'Frente a la línea base y al Bañaderos: la espera presencial y la cola máxima no empeoran más de un 10 % y la mediana de recogida es ≤ 2 min desde «listo».', 'colas, cola, espera, tiempos, tiempo de espera, recogida, waiting, queue, minutos'),
  e('/piloto', 'h3', 'H3 · Más compras y ticket medio', 'Venta por pasajero +5 % o más sobre el control en las semanas 3 y 4 de servicio, sin bajar el ticket medio. Se compara con la línea base y el control por diferencia en diferencias.', 'ventas, ticket medio, venta por pasajero, ingresos, facturación, gasto, upselling, incremento'),
  e('/piloto', 'h4', 'H4 · Operativa sin ampliar dotación', 'Carga percibida de la tripulación ≤ 3,0, 0 horas extra atribuibles y ningún tripulante añadido. Encuesta semanal durante el servicio frente a la de la línea base.', 'tripulación, carga de trabajo, horas extra, dotación, personal, encuesta, bienestar, personas, staff, workload, impacto en tripulación'),
  e('/piloto', 'diseno-experimental', 'Diseño experimental', '2 semanas de preparación + línea base (se instala el equipo y, a la vez, se mide cómo está hoy, sin FredOnBoard), 4 de servicio (arranque, ajuste y servicio estable) y 1 de análisis con la decisión el viernes.', 'calendario del piloto, semanas, cronograma, línea base, metodología, experimento, despliegue, cuánto dura'),
  e('/piloto', 'grupo-de-control', 'Grupo de control: Bañaderos Express', 'Buque gemelo en la misma ruta, medido igual pero sin FredOnBoard, para separar el efecto del servicio con diferencia en diferencias.', 'grupo de control, bañaderos, comparación, control, diferencia en diferencias, estadística, muestra'),
  e('/piloto', 'panel-kpis', 'Panel de KPIs del piloto', 'Simulación semanal frente al control y la línea base: venta por pasajero, % que compra, ticket medio y espera en barra, en tres escenarios.', 'kpis, kpi, indicadores, métricas, dashboard, panel, medición, resultados, seguimiento, metrics'),
  e('/piloto', 'kpis-canarios', 'KPIs canarios y de sostenibilidad', 'Producto canario y KM0 sobre la venta, tickets en papel evitados, pedidos «sin cubiertos ni bolsa», merma, uso por Tarifa Joven y satisfacción.', 'sostenibilidad, medio ambiente, papel, merma, desperdicio, km0, canario, producto canario, tarifa joven, satisfacción, nps, esg, green'),
  e('/piloto', 'criterios-de-decision', 'Criterios de decisión', 'En la semana de análisis, tras las 4 de servicio: escalar, ajustar y repetir, o parar. Se para si la espera presencial empeora más de un 20 % dos semanas seguidas o hay un pedido duplicado cobrado.', 'decisión, go no go, parar, escalar, criterios, umbral de parada, stop, continuar'),
  e('/piloto', 'plan-de-escalado', 'Plan de escalado por olas', 'Si el resultado es «escalar», el orden sigue el tipo de travesía: Ola 1, Bañaderos Express y fast ferries medios; Ola 4, el ferry convencional.', 'escalado, olas, flota, rollout, expansión, siguiente paso, otros barcos, más barcos'),
  e('/piloto', 'supuestos', 'Supuestos a validar con Fred. Olsen', 'Ágora, conectividad, espacio de recogida, pagos y devoluciones, tripulación y datos de pasajeros: qué suponemos, qué hay que validar y qué pasa si no se cumple.', 'supuestos, validar, dependencias, condiciones, requisitos, preguntas abiertas, assumptions, ágora, pagos'),

  // ---------------------------------------------------------------- Futuro
  e('/futuro', 'ideas-por-horizonte', 'Ideas por horizonte', 'Lo que FredOnBoard podría ser después del piloto, agrupado en «Tras el piloto», «Escalado» y «Exploración», con esfuerzo estimado y KPI.', 'futuro, roadmap, hoja de ruta, ideas, evolución, próximos pasos, visión, después del piloto, innovación'),
  e('/futuro', 'tarjeta-wallet', 'Tarjeta FredOnBoard en la wallet, conectada a Fred. Olsen Plus', 'La cara visible de Fred. Olsen Plus a bordo, en la wallet del móvil: los puntos son Plus Points y no se crea un programa paralelo.', 'wallet, fidelización, plus points, puntos, tarjeta, loyalty, socios, bonos, bono, recompensas, apple wallet, google wallet'),
  e('/futuro', 'caducidad', 'Antes de que se acabe: productos que caducan pronto o rotan poco', 'Destacar con precio especial los productos que van a perecer pronto o se consumen menos: menos desperdicio y menos merma, en línea con «En Armonía con el Mar».', 'caducidad, merma, desperdicio, perecederos, sostenibilidad, descuento, food waste, stock'),
  e('/futuro', 'valoracion', 'Valoración posviaje y email de cierre', 'Un email posviaje con el ticket, la opción de valorar el servicio y la propuesta del siguiente viaje.', 'valoración, encuesta, satisfacción, feedback, email, posviaje, opinión, nps, reseña'),
  e('/futuro', 'integracion-app', 'Integración en la app de Fred. Olsen / On Board Club', 'Que FredOnBoard viva dentro de On Board Club y de la app de la naviera, reutilizando el billete y, si procede, el perfil del socio.', 'app, aplicación, on board club, integración, app nativa, móvil, descargar'),
  e('/futuro', 'entrega-sitio', 'Entrega en tu sitio', 'Llevar el pedido a la zona donde está el pasajero; hoy la entrega solo puede ser en el punto de recogida, y lo notan más quienes tienen movilidad reducida o van con niños.', 'entrega en asiento, delivery, at-seat, movilidad reducida, accesibilidad, niños, familias, llevar el pedido'),
  e('/futuro', 'ofertas', 'Ofertas personalizadas', 'Ofertas a medida según el histórico de compras, el momento de la travesía y el nivel en Fred. Olsen Plus.', 'ofertas, promociones, personalización, descuentos, marketing, upselling, recomendaciones, crm'),
  e('/futuro', 'maqueta-flota', 'Panel de flota para la dirección', 'Una vista por encima de los managers de cada barco: buques en ruta, pedidos y ventas por buque, comparativa entre barcos y rutas, y carta publicada en toda la flota o por grupos.', 'dirección, flota, dashboard, director de líneas, comparar buques, carta maestra, panel, gestión, management, directivos'),
  e('/futuro', 'maqueta-tienda', 'Catálogo de la tienda a bordo', 'Catálogo separado de la carta, con stock y precios de Ágora: el pasajero reserva desde el móvil, paga en la app o en el mostrador y recoge antes de bajarse del barco.', 'tienda a bordo, tienda, shop, duty free, retail, compras, souvenirs, reserva, catálogo, producto canario, regalos'),

  // ---------------------------------------------------------------- Stack
  e('/stack', 'arquitectura', 'Arquitectura', 'Móviles y tablet entran por la red local a bordo, el servidor del barco habla con Ágora y la nube recibe una copia por Starlink con cola de salida y sin pedidos duplicados.', 'arquitectura, diagrama, tecnología, sistema, cómo funciona, infraestructura, nube, cloud, servidor, técnico'),
  e('/stack', 'red-local', 'Red local a bordo: wifi y portal sin internet', 'El mismo principio que el entretenimiento a bordo de los aviones: el portal se sirve desde un equipo del propio barco, sin salir a internet. Incluye el modo degradado cuando Starlink cae.', 'offline, sin conexión, sin internet, wifi, portal cautivo, red local, starlink, conectividad, cobertura, modo degradado, satélite, local-first, qué pasa sin conexión'),
  e('/stack', 'failsafes', 'Failsafes: si falla la red', 'Dos QR cubren el hueco sin internet: uno en la barra que actualiza el stock y otro con el pedido en el móvil del pasajero. Cada pedido lleva una clave única y no se duplica.', 'failsafe, qr, sin red, caída, fallo, respaldo, backup, offline, duplicados, idempotencia, plan b, sin conexión'),
  e('/stack', 'capas', 'Capas: prototipo hoy y producción', 'Qué hay ya construido en el prototipo y qué se propone para producción, capa a capa.', 'stack, tecnologías, react, typescript, node, postgresql, producción, prototipo, desarrollo, tech, pwa'),
  e('/stack', 'agora', 'Cómo nos integramos con Ágora', 'Conector FredOnBoard ↔ Ágora en el servidor del barco: lee carta, precios y stock, escribe cada pedido como venta, con cola de reintentos y conciliación diaria por cierre Z. Con alternativas según dónde esté Ágora.', 'ágora, agora, tpv, caja, pos, integración, conector, api, punto de venta, cierre z, modo puente, erp, integración con la caja'),
  e('/stack', 'flujo-agora', 'Qué datos viajan entre Ágora y FredOnBoard', 'Ágora manda en lo que se vende y a qué precio (carta, precios, stock, ventas y cierres Z); FredOnBoard devuelve lo que se ha vendido y cobrado.', 'datos, flujo, sincronización, ventas, stock, precios, conciliación, método de pago, devoluciones, caja'),
  e('/stack', 'requisitos-agora', 'Requisitos y supuestos a validar', 'Requisitos técnicos y supuestos sobre Ágora y la red a bordo: módulo de integración licenciado, acceso por API, dónde corre Ágora y quién mantiene el conector.', 'requisitos, supuestos, ágora, red, validar, it, técnico, licencia, api'),

  // ---------------------------------------------------------------- Comunicación (pestaña «Plan base»)
  e('/comunicacion', 'objetivos', 'Objetivos y mensaje central', 'Mensaje central: «Pide sin levantarte, recoge sin colas». Sin instalar nada, dentro de On Board Club y con la carta que destaca lo elaborado en Canarias.', 'mensaje, objetivos, comunicación, claim, eslogan, on board club, posicionamiento, marketing, valores', BASE),
  e('/comunicacion', 'publicos', 'Públicos', 'Qué necesita oír cada público y por qué canal: residente frecuente, turista (ES / EN / DE), joven con Tarifa Joven, Clase Oro, persona mayor o sin móvil y tripulación.', 'públicos, segmentos, target, audiencia, clase oro, turista, residente, joven, tarifa joven, mayores, idiomas, inglés, alemán, sin móvil', BASE),
  e('/comunicacion', 'puntos-de-contacto', 'Puntos de contacto a lo largo del viaje', 'Canales antes, en el embarque, a bordo y a la llegada: email del billete, WhatsApp, SMS, portal wifi, QR en las mesas, megafonía en español e inglés y cartelería.', 'canales, touchpoints, email, whatsapp, sms, megafonía, qr, cartelería, portal wifi, pasajeros, cómo se comunica a los pasajeros, idiomas, inglés', BASE),
  e('/comunicacion', 'calendario', 'Calendario de lanzamiento del piloto', 'Pre-lanzamiento (las 2 semanas de preparación + línea base), lanzamiento (semana 1 de servicio), refuerzo (semanas 2 a 4 de servicio) y consolidación (semana de análisis y siguientes), con Plus Points extra en el primer pedido como incentivo propuesto.', 'calendario, lanzamiento, campaña, fechas, cronograma, incentivo, bono, bonos, plus points, descuento, launch', BASE),
  e('/comunicacion', 'tripulacion', 'Comunicación interna y formación de la tripulación', 'Sesión de 30 minutos, chuleta de una página, qué hacer si algo falla y cómo se mide su carga para no ampliar la dotación.', 'tripulación, formación, comunicación interna, personal, empleados, crew, training, impacto en tripulación, carga, camareros, rrhh, personas', BASE),
  e('/comunicacion', 'hilo-canario', 'El hilo canario, visible', '«Elaborado en Canarias» y filtro KM0 en la carta, opción «sin cubiertos ni bolsa» y ventajas de Tarifa Joven visibles dentro de On Board Club.', 'canario, producto canario, km0, sostenibilidad, local, identidad, tarifa joven, papel cero, talento canario', BASE),
  e('/comunicacion', 'kpis', 'KPIs de comunicación', 'Alcance, % que escanea el QR, aperturas de email y WhatsApp, clics, conversión a pedido y satisfacción, con metas propuestas como supuestos.', 'kpis, kpi, métricas, indicadores, alcance, conversión, aperturas, marketing, medición, ctr', BASE),
  // Pestañas
  e('/comunicacion', 'redes-sociales', 'Análisis de las redes sociales de Fred. Olsen Express', 'Las cinco redes (Facebook, YouTube, Instagram, LinkedIn y TikTok), datos verificados, conclusiones y una calculadora de engagement.', 'redes sociales, rrss, instagram, facebook, tiktok, linkedin, youtube, engagement, social media, seguidores', { pestana: 'pestana-redes' }),
  e('/comunicacion', 'lanzamiento-redes', 'Plan de lanzamiento de FredOnBoard en redes', 'Qué se publica en cada red para lanzar el servicio, con formatos y textos propuestos.', 'lanzamiento, redes, publicaciones, contenidos, posts, campaña, marketing digital, copy', { pestana: 'pestana-lanzamiento' }),
  e('/comunicacion', 'canales', 'Canales de la solución: WhatsApp, email, SMS y cartelería con QR', 'Aviso de WhatsApp en el check-in, cartelería a bordo con QR, email y avisos por SMS.', 'whatsapp, email, sms, cartelería, qr, notificaciones, avisos, canales, mensajes, cómo se comunica a los pasajeros', { pestana: 'pestana-canales' }),
  e('/comunicacion', 'buyer-personas', 'Buyer personas', 'Cinco perfiles: Yaiza (viaja por trabajo entre islas), Hugo (17 años, Tarifa Joven), Anke (visitante alemana), Manuel (71 años, de Agaete) y Marta (directiva, Clase Oro).', 'buyer personas, perfiles, clientes, usuarios, clase oro, turista, alemán, idiomas, mayores, joven, segmentos', { pestana: 'pestana-personas' }),
  e('/comunicacion', 'campana', 'Campaña de lanzamiento: piezas finales', 'Piezas de cartelería a bordo, redes sociales, canales digitales y variantes por público, en tres fases: teaser, lanzamiento y refuerzo.', 'campaña, marketing, piezas, carteles, creatividades, publicidad, diseño, teaser, mupi, anuncios, branding', { pestana: 'pestana-campana' }),

  // ---------------------------------------------------------------- Journey
  e('/journey', 'pasajero-paso-1', 'Pasajera: compra el billete y descubre FredOnBoard', 'En el email de confirmación aparece «Tu viaje con FredOnBoard». Lo abre sin descargar nada ni crear una cuenta: su localizador de billete la identifica.', 'journey, pasajero, experiencia de cliente, customer journey, viaje, sin cuenta, sin app, localizador, email', PAX),
  e('/journey', 'pasajero-paso-2', 'Pre-pide el desayuno', 'Elige producto y franja de recogida y paga antes de zarpar: la barra sabe qué preparar antes del pico de la mañana (38 % de la facturación).', 'pre-pedido, prepedido, preorder, antes de embarcar, desayuno, franja, reserva, anticipado', PAX),
  e('/journey', 'pasajero-paso-4', 'Pide sin levantarse', 'Pide en dos toques viendo solo productos disponibles y la siguiente franja libre; el pedido no se duplica aunque se corte la conexión.', 'pedir, pedido, sin levantarse, asiento, click and collect, móvil, stock', PAX),
  e('/journey', 'pasajero-paso-5', 'Aviso y recogida en segundos', 'Recibe el aviso «Tu pedido está listo», enseña el QR en el punto FredOnBoard de la barra y se lo lleva: sin cobro ni preguntas.', 'recogida, aviso, qr, listo, colas, notificación, pick-up, entrega', PAX),
  e('/journey', 'pasajero-paso-6', 'Llegada, valoración y próximo viaje', 'Aviso 15 minutos antes de llegar, valoración del servicio, ticket y Plus Points.', 'llegada, valoración, plus points, fidelización, repetir, posviaje', PAX),
  e('/journey', 'barra-paso-1', 'Barra: recibe la previsión del viaje', 'Al empezar el turno, la tablet de barra muestra cuántos pre-pedidos hay para la salida y qué productos piden, para adelantar el trabajo antes del pico.', 'barra, tripulación, camarero, tablet, previsión, turno, crew, impacto en tripulación', BARRA),
  e('/journey', 'barra-paso-2', 'Prepara por franjas', 'Los pre-pedidos llegan agrupados por franjas de 5 minutos con el tope de capacidad de la barra: nunca entran más pedidos de los que puede servir.', 'franjas, capacidad, picos, colas, tope, saturación, slots', BARRA),
  e('/journey', 'barra-paso-3', 'Abre el servicio y revisa el stock', 'Confirma el stock inicial de la travesía y marca con un toque lo que no hay hoy; la carta del pasajero se actualiza al instante.', 'stock, inventario, agotado, agotados, existencias, disponibilidad, carta', BARRA),
  e('/journey', 'barra-paso-4', 'Prepara sin interrupciones', 'Los pedidos llegan pagados y con su franja; pasan de «Recibido» a «Preparando» y «Listo» con un toque, y la barra puede pausar si se satura.', 'pausa, preparar, tablet, cola de pedidos, estados, saturación', BARRA),
  e('/journey', 'barra-paso-6', 'Cierre de pedidos y de caja', 'Los pedidos se cierran 20 minutos antes de atracar y las ventas digitales se cuadran solas con el TPV.', 'cierre de caja, conciliación, tpv, ágora, cuadrar, caja, cierre z', BARRA),
  e('/journey', 'manager-paso-2', 'Manager: ajusta la capacidad a la demanda', 'Ve la previsión de la salida (pre-pedidos e histórico) y ajusta el tope de pedidos por franja y el horario de apertura y cierre.', 'manager, gestión, capacidad, reglas, responsable de restauración, f&b, servicios a bordo', MANAGER),
  e('/journey', 'manager-paso-4', 'Detecta saturación y actúa', 'Una alerta indica que una cafetería supera el tiempo objetivo: el manager redirige pedidos a otra cafetería o envía un mensaje a los pasajeros.', 'alertas, saturación, tiempos, colas, picos, incidencias', MANAGER),
  e('/journey', 'manager-paso-6', 'Mide el impacto', 'Compara la venta por pasajero, la adopción y el ticket medio con la línea base del piloto y con el grupo de control.', 'analítica, kpis, impacto, resultados, medir, informe', MANAGER),
  e('/journey', 'mvp', 'MVP del piloto', 'Sin cuenta para el pasajero, Click & Collect a bordo y pre-pedido antes de embarcar, con tablet de barra y panel de gestión. Valoración, Plus Points y ofertas quedan en la hoja de ruta.', 'mvp, alcance, qué incluye, funcionalidades, scope, mínimo viable'),

  // ---------------------------------------------------------------- Prototipo
  e('/prototipo', 'perfiles', 'Prototipo: los tres perfiles', 'Web del pasajero, tablet de barra y panel del manager comparten el mismo estado en tiempo real y se abren a pantalla completa.', 'prototipo, demo, app, probar, pantallas, maqueta, mockup, ver funcionando, tablet, manager'),
  e('/prototipo', 'pruebalo', 'Pruébalo en tu móvil y guion de demo', 'QR para abrir el prototipo en el móvil, billetes de prueba (en inglés, en alemán con Clase Oro y con Tarifa Joven) y guion de demo para el jurado.', 'probar, móvil, qr, demo, billetes de prueba, guion, idiomas, inglés, alemán, clase oro, tarifa joven'),

  // ---------------------------------------------------------------- Benchmark
  e('/benchmark', 'cifras-clave', 'Cifras clave del benchmark', 'Cuántos pasajeros compran hoy, 0 navieras con pedido móvil a bordo verificado, +42 % de mejor uplift publicado (dato del proveedor) y 45 M€ de inversión prevista de Baleària Canarias.', 'competencia, competidores, baleària, armas, ventana competitiva, uplift, cifras, oportunidad, urgencia'),
  e('/benchmark', 'punto-de-partida', 'El punto de partida: Bajamar Express', 'Datos oficiales de enero a abril de 2026: facturación, tickets, ticket medio y pasajeros estimados.', 'datos, ventas, facturación, ticket medio, bajamar, línea base, situación actual'),
  e('/benchmark', 'preguntas-del-reto', 'Las 8 preguntas del reto, resueltas con evidencia', 'Cada cuestión abierta de Fred. Olsen, unida a lo que ya funciona fuera y a nuestra propuesta.', 'reto, preguntas, retos, cuestiones, evidencia'),
  e('/benchmark/A', 'matriz', 'Benchmark competitivo · Navieras', '¿Dónde está Fred. Olsen frente a las navieras de Canarias y Europa en digital y servicio a bordo? Matriz y fichas de Baleària, Stena Line, DFDS, Molslinjen, Brittany Ferries y más.', 'navieras, competidores, competencia, baleària, armas, stena, dfds, molslinjen, ferries, comparativa, benchmark, matriz, fichas'),
  e('/benchmark/A', 'insights', 'Insights de las navieras', 'El pedido móvil desde el asiento es un hueco real en navieras; lanzar sin descargar app; la fidelización mueve la adopción y el producto canario diferencia el F&B.', 'insights, aprendizajes, conclusiones, oportunidad, valoración de la app, bono, incentivo'),
  e('/benchmark/A', 'tendencias', 'Tendencias del sector marítimo', 'El gasto a bordo como motor de ingresos, la conectividad por satélite LEO, la app como llave y monedero y la consolidación en Canarias: Baleària compra Armas.', 'tendencias, sector, mercado, starlink, consolidación, canarias, trends, armas'),
  e('/benchmark/B', 'matriz', 'Benchmark funcional · Click & Collect', '¿Quién resuelve ya «pedir desde el sitio y recoger sin colas»? OUIGO, Iberia Express con Immfly, Starbucks, Chipotle, estadios, cruceros y retail.', 'click and collect, referentes, starbucks, ouigo, iberia, immfly, ryanair, chipotle, mcdonalds, estadios, cruceros, aerolíneas, trenes, best practices'),
  e('/benchmark/B', 'insights', 'Insights de Click & Collect', 'El mayor uplift publicado viene del pedido conectado al TPV; cierre anticipado y franjas contra el pico; servidor local a bordo para la mala conexión; no dejar fuera a los pasajeros sin móvil.', 'insights, aprendizajes, buenas prácticas, lecciones'),
  e('/benchmark/B', 'tendencias', 'Tendencias del pedido móvil', 'Pedido sin app con QR y web, servidor local o Bluetooth sin internet, franjas de entrega y el cuello de botella en la recogida que crea el propio éxito del pedido móvil.', 'tendencias, pedido móvil, qr, trends'),
  e('/datos', 'conclusiones', 'Qué nos dicen las ventas actuales', 'La mañana es el pico, el producto es rápido y repetible, y con 1,37 € por pasajero solo compra una parte pequeña de los pasajeros: hay margen de conversión.', 'datos, ventas, conclusiones, análisis, bajamar, línea base, oportunidad, conversión'),
  e('/datos', 'facturacion-por-franja', 'Facturación por franja', 'Reparto de la facturación del Bajamar Express por franja horaria; la mañana concentra la mayor parte.', 'franjas, horas, mañana, pico, horario, demanda, colas'),
  e('/datos', 'top-productos', 'Top 10 productos', 'Los productos más vendidos; el combo «bollería + bebida caliente» ya funciona y es candidato a oferta exclusiva del canal móvil.', 'productos, más vendidos, carta, bocadillos, café, familias, menú, combos'),
  e('/datos', 'evolucion-mensual', 'Evolución mensual', 'Facturación y ticket medio de enero a abril de 2026; abril es el mejor mes del periodo.', 'meses, evolución, tendencia, estacionalidad, mensual'),
  e('/ranking', 'ranking', 'Ranking y radar', 'Puntuación ponderada con los criterios del jurado (UX 40 %, innovación 38 %, viabilidad 12 %, escalabilidad 10 %); el peso de cada vertical se puede ajustar.', 'ranking, puntuación, mejores, comparativa, radar, pesos, criterios, jurado'),
  e('/retos', 'colas', '¿Cómo evitamos crear otra cola para recoger?', 'Lo que hacen Chipotle, Starbucks, Avanti West Coast o Domino’s y nuestra propuesta. KPI: tiempo desde «Listo» hasta la recogida (< 2 min).', 'colas, cola, espera, recogida, queue, tiempo, aglomeración, tiempos'),
  e('/retos', 'picos', '¿Qué pasa si entran muchos pedidos a la vez?', 'Franjas con capacidad limitada y botón de pausa, como OUIGO SMARTBAR, Skippio o Starbucks. KPI: pedidos por franja frente a capacidad.', 'picos, saturación, demanda, capacidad, franjas, hora punta, rush, colas'),
  e('/retos', 'stock', '¿Cómo sabemos qué productos están disponibles?', 'Stock en tiempo real como AirFi o Immfly + Iberia Express, sin cancelar el pedido entero como OUIGO. KPI: pedidos con producto agotado (objetivo: 0).', 'stock, inventario, agotados, disponibilidad, existencias, escandallo, roturas'),
  e('/retos', 'conexion', '¿Qué pasa si el barco tiene mala conexión?', 'Red local a bordo que sincroniza cuando hay enlace, como AirFi, Wizz Air o SwipeStation. KPI: pedidos duplicados (objetivo: 0).', 'offline, sin conexión, conectividad, internet, starlink, cobertura, wifi, mala conexión'),
  e('/retos', 'integracion', '¿Hay que integrarlo con el TPV o los sistemas actuales?', 'El mayor incremento publicado (+42 % de ticket medio) llega con el pedido conectado al TPV. KPI: horas de conciliación manual y diferencias entre ventas web y TPV.', 'tpv, caja, ágora, integración, sistemas, pos, conciliación, integración con la caja'),
  e('/retos', 'convivencia', '¿Cómo atendemos a quien no quiera usar el móvil?', 'La barra tradicional sigue, con un único stock para los dos canales; web accesible (letra grande, alto contraste, ES/EN/DE) y opción de que un acompañante pida por otro.', 'accesibilidad, mayores, sin móvil, inclusión, brecha digital, idiomas, inglés, alemán, contraste, discapacidad, barra tradicional, accessibility'),
  e('/retos', 'errores', '¿Qué hacemos con errores, cancelaciones o problemas de pago?', 'Referentes: cancelación gratuita hasta que empieza la franja y cobro tras la entrega (OUIGO), prepago en un toque con wallet (Starbucks). KPI: incidencias resueltas sin intervención de la tripulación.', 'pagos, pago, errores, cancelaciones, devoluciones, reembolsos, incidencias, tarjeta, cobro, refund'),
  e('/retos', 'piloto', '¿Cómo demostramos que aumentan las ventas?', 'Referentes como Iberia Express (+42 % de ticket medio, dato del proveedor), Tampa Bay Rays y Molslinjen. KPI: venta por pasajero, ticket medio y % de pasajeros que compran.', 'demostrar, ventas, evidencia, resultados, piloto, aumentar ventas, prueba'),
  e('/simulador', 'impacto', 'Simulador de impacto', 'Parte de los datos reales del Bajamar Express (ene–abr 2026) y mueve nuevos compradores, compras por el móvil y subida del ticket para ver la facturación incremental.', 'simulador, what if, impacto, calculadora, facturación incremental, escenarios, supuestos, proyección, ventas'),
  e('/simulador', 'costes', 'Costes anticipables', 'Costes únicos y recurrentes de un piloto de 1 buque con 3 cafeterías, editables. Sin presupuestos de proveedor, desarrollo y soporte son supuestos.', 'costes, inversión, presupuesto, mantenimiento, nube, soporte, recurrentes, euros, €'),
  e('/simulador', 'comision-pasarela', 'Comisión de la pasarela de pago', 'Tarifa pública de Stripe frente a la del plan, y cuánto supone la comisión por pedido.', 'comisión, pasarela, stripe, pagos, tarjeta, fees, banco'),
  e('/simulador', 'impacto-wifi', 'Impacto en el wifi y la conectividad', 'Tráfico de los pedidos frente al uso total de la red y coste si todo saliera por satélite: los pedidos de todo un año caben en un bloque de Starlink.', 'wifi, ancho de banda, datos, starlink, satélite, gb, conectividad, consumo'),
  e('/simulador', 'resultado-neto', 'Del impacto al resultado neto', 'Aplica el margen bruto de la barra (supuesto) y resta los costes para llegar al resultado neto.', 'resultado neto, beneficio, margen, payback, roi, rentabilidad'),
  e('/metodologia', 'rubrica', 'Metodología: rúbrica de puntuación', 'Escala de 1 a 5 por vertical; lo que no tiene información verificable se excluye del cálculo. Las cifras de proveedores se señalan como tales.', 'metodología, rúbrica, puntuación, cómo se hizo, criterios, method'),
  e('/metodologia', 'limitaciones', 'Limitaciones del benchmark', 'Muchas evidencias de estadios son de 2014–2019, pocas operadoras publican KPIs y de Ágora solo hay información pública del producto.', 'limitaciones, sesgos, debilidades, cautelas'),
  e('/metodologia', 'fuentes', 'Fuentes del benchmark', 'Listado completo de las fuentes consultadas; investigación cerrada en octubre de 2026.', 'fuentes, referencias, bibliografía, enlaces'),
]

/* ------------------------------------------------------------------ preguntas frecuentes (faq.ts) */
// faq.ts no se muestra como página propia (/faq redirige a /stack): cada pregunta apunta a la sección donde se trata su tema.

type Destino = { ruta: string; seccion: string; pestana?: string }
const D = (ruta: string, seccion: string, pestana?: string): Destino => ({ ruta, seccion, pestana })

const DESTINO_FAQ: Record<string, Destino> = {
  pwa: D('/stack', 'arquitectura'),
  stack: D('/stack', 'capas'),
  edge: D('/stack', 'red-local'),
  sync: D('/stack', 'failsafes'),
  stock: D('/retos', 'stock'),
  'prototipo-real': D('/stack', 'capas'),
  mantenimiento: D('/implementacion', 'canario'),
  ia: D('/stack', 'capas'),
  'app-actual': D('/futuro', 'integracion-app'),
  starlink: D('/stack', 'red-local'),
  'ancho-banda': D('/simulador', 'impacto-wifi'),
  'acceso-offline': D('/stack', 'red-local'),
  'offline-garantia': D('/stack', 'failsafes'),
  'pago-offline': D('/retos', 'errores'),
  pci: D('/implementacion', 'recurso-shield'),
  qr: D('/stack', 'failsafes'),
  'wifi-seguridad': D('/stack', 'red-local'),
  tpv: D('/stack', 'agora'),
  reservas: D('/implementacion', 'recurso-plug'),
  plus: D('/implementacion', 'fase-2'),
  tablet: D('/journey', 'barra-paso-4', 'perfil-barra'),
  carga: D('/piloto', 'h4'),
  conciliacion: D('/stack', 'flujo-agora'),
  'coste-infra': D('/implementacion', 'desglose-de-costes'),
  comision: D('/simulador', 'comision-pasarela'),
  uplift: D('/implementacion', 'modelo-de-negocio'),
  plazos: D('/implementacion', 'hoja-de-ruta'),
  muestra: D('/piloto', 'diseno-experimental'),
  control: D('/piloto', 'grupo-de-control'),
  parada: D('/piloto', 'criterios-de-decision'),
  rgpd: D('/implementacion', 'recurso-shield'),
  alergenos: D('/implementacion', 'recurso-shield'),
  proveedores: D('/implementacion', 'riesgos'),
  'inv-escandallo': D('/retos', 'stock'),
  'inv-reposicion': D('/journey', 'barra-paso-3', 'perfil-barra'),
  'inv-agotados': D('/retos', 'stock'),
  'inv-cantidades': D('/piloto', 'kpis-canarios'),
  'inv-expendedoras': D('/retos', 'convivencia'),
  'inv-edades': D('/comunicacion', 'buyer-personas', 'pestana-personas'),
  'on-board-club': D('/comunicacion', 'objetivos', 'pestana-base'),
  canario: D('/implementacion', 'canario'),
  joven: D('/comunicacion', 'publicos', 'pestana-base'),
}

const CLAVES_CATEGORIA: Record<Categoria, string> = {
  'Stack técnico': 'tecnología, stack, técnico, arquitectura, desarrollo',
  'Conectividad y offline': 'offline, sin conexión, sin internet, conectividad, wifi, starlink, qué pasa sin conexión',
  'Pagos y seguridad': 'pagos, seguridad, tarjeta, pci, fraude',
  Integraciones: 'integración, ágora, tpv, caja, sistemas',
  'Operativa a bordo': 'operativa, tripulación, barra, personal, impacto en tripulación, carga de trabajo',
  Inventario: 'inventario, stock, escandallo, aprovisionamiento, agotados',
  'Negocio y costes': 'negocio, costes, roi, retorno, inversión, euros, rentabilidad',
  Piloto: 'piloto, prueba, kpi, medición',
  'Legal y datos': 'legal, rgpd, privacidad, datos, normativa',
}

const PREGUNTAS: Entrada[] = FAQ.flatMap((p) => {
  const d = DESTINO_FAQ[p.id]
  if (!d) return []
  return [
    {
      ruta: d.ruta,
      seccion: d.seccion,
      pestana: d.pestana,
      pagina: PAGINAS[d.ruta] ?? d.ruta,
      titulo: p.q,
      resumen: p.corto,
      claves: CLAVES_CATEGORIA[p.cat].split(',').map((c) => c.trim()),
      tipo: 'faq' as const,
    },
  ]
})

export const INDICE: Entrada[] = [...SECCIONES, ...PREGUNTAS]

/** Ruta legible completa de un destino: «Negocio › Plan de implementación › Modelo de negocio». */
export function rutaLegible(x: { ruta: string; seccion: string }): string {
  const sec = SECCIONES.find((s) => s.ruta === x.ruta && s.seccion === x.seccion)
  const pagina = sec?.pagina ?? PAGINAS[x.ruta] ?? x.ruta
  return sec ? `${pagina} › ${sec.titulo}` : pagina
}

/* ------------------------------------------------------------------ sugerencias sin texto */

export type Sugerencia = { pregunta: string; ruta: string; seccion: string; pestana?: string }

/** «Preguntas frecuentes en la sala» que se muestran con el buscador vacío. */
export const SUGERENCIAS: Sugerencia[] = [
  { pregunta: '¿Y el retorno de la inversión?', ruta: '/implementacion', seccion: 'modelo-de-negocio' },
  { pregunta: '¿Qué impacto tiene en la tripulación?', ruta: '/implementacion', seccion: 'recurso-users' },
  { pregunta: '¿Cómo se integra con la caja (Ágora)?', ruta: '/stack', seccion: 'agora' },
  { pregunta: '¿Qué pasa si no hay conexión?', ruta: '/stack', seccion: 'red-local' },
  { pregunta: '¿Cómo se comunica a los pasajeros?', ruta: '/comunicacion', seccion: 'puntos-de-contacto', pestana: 'pestana-base' },
  { pregunta: '¿Cuánto dura el piloto?', ruta: '/piloto', seccion: 'en-un-vistazo' },
]

/** URL interna (para useNavigate) de una entrada o sugerencia. */
export const destino = (x: { ruta: string; seccion: string; pestana?: string }) =>
  `${x.ruta}?s=${encodeURIComponent(x.seccion)}${x.pestana ? `&t=${encodeURIComponent(x.pestana)}` : ''}`

/* ------------------------------------------------------------------ búsqueda */

// Marcas diacríticas combinantes (U+0300–U+036F) que deja normalize('NFD')
const DIACRITICOS = new RegExp('[' + String.fromCharCode(0x300) + '-' + String.fromCharCode(0x36f) + ']', 'g')

/** Minúsculas, sin tildes ni diéresis, «€» como «euro» y solo letras, números y espacios. */
export const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(DIACRITICOS, '')
    .replace(/€/g, ' euro ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const VACIAS = new Set(
  'a al de del el la las lo los un una unos unas y o u e en con por para que se es son su sus como cual cuales cuanto cuanta cuantos cuantas me nos os le les mi tu hay ya si no pero mas muy esto esta este eso the of and to is'.split(
    ' ',
  ),
)

/** Tokens útiles de una consulta (sin palabras vacías, salvo que la consulta solo tenga esas). */
export function tokenizar(q: string): string[] {
  const todos = normalizar(q).split(' ').filter(Boolean)
  const utiles = todos.filter((t) => !VACIAS.has(t))
  return utiles.length ? utiles : todos
}

/** Raíz muy simple para singular/plural: «colas» → «cola», «riesgos» → «riesgo». */
const SUFIJOS = ['aciones', 'iciones', 'acion', 'icion', 'iones', 'ion', 'adas', 'ados', 'idas', 'idos', 'ada', 'ado', 'ida', 'ido', 'ar', 'er', 'ir', 'es', 'a', 'o', 'e']
/** Raíz muy simple para comparar formas de una palabra: «colas» = «cola», «escalar» = «escalado», «inversiones» = «inversión». */
function raiz(w: string): string {
  if (w.length > 4 && w.endsWith('s')) w = w.slice(0, -1)
  for (const suf of SUFIJOS) if (w.endsWith(suf) && w.length - suf.length >= 4) return w.slice(0, -suf.length)
  return w
}

/** 3 = palabra exacta (o misma raíz), 2 = prefijo, 1 = contenida (solo tokens de 4+ letras), 0 = nada. */
export function coincide(token: string, palabra: string): number {
  if (palabra === token || raiz(palabra) === raiz(token)) return 3
  if (palabra.startsWith(token)) return 2
  if (token.length >= 4 && palabra.includes(token)) return 1
  return 0
}

type Preparada = { entrada: Entrada; titulo: string[]; claves: string[]; resumen: string[]; pagina: string[]; tituloTxt: string; clavesTxt: string }

const palabras = (s: string) => normalizar(s).split(' ').filter(Boolean)

const PREPARADO: Preparada[] = INDICE.map((entrada) => ({
  entrada,
  titulo: palabras(entrada.titulo),
  claves: palabras(entrada.claves.join(' ')),
  resumen: palabras(entrada.resumen),
  pagina: palabras(entrada.pagina),
  tituloTxt: normalizar(entrada.titulo),
  clavesTxt: entrada.claves.map(normalizar).join(' | '),
}))

/** Respuestas principales a las preguntas típicas de la sala: desempatan a su favor. */
const DESTACADAS = new Set([
  '/implementacion#modelo-de-negocio',
  '/implementacion#recurso-users',
  '/implementacion#riesgos',
  '/implementacion#hoja-de-ruta',
  '/stack#agora',
  '/stack#red-local',
  '/comunicacion#puntos-de-contacto',
  '/piloto#en-un-vistazo',
  '/retos#colas',
  '/futuro#maqueta-tienda',
])

// Peso de cada campo: título > claves > resumen > página
const PESOS = { titulo: 10, claves: 7, resumen: 3, pagina: 2 } as const
const FACTOR = [0, 0.35, 0.75, 1] // por tipo de coincidencia: nada, contenida, prefijo, exacta

function mejor(token: string, lista: string[]): number {
  let m = 0
  for (const w of lista) {
    const c = coincide(token, w)
    if (c > m) m = c
    if (m === 3) break
  }
  return FACTOR[m]
}

export type Resultado = Entrada & { puntos: number }

/** Busca en el índice: sin tildes ni mayúsculas, por tokens y con coincidencia por prefijo. Devuelve como mucho `max` resultados. */
export function buscar(q: string, max = 8): Resultado[] {
  const tokens = tokenizar(q)
  if (!tokens.length) return []
  const frase = tokens.join(' ')
  const out: { r: Resultado; n: number }[] = []
  for (const p of PREPARADO) {
    let puntos = 0
    let n = 0
    for (const t of tokens) {
      const s =
        Math.max(mejor(t, p.titulo) * PESOS.titulo, mejor(t, p.claves) * PESOS.claves, mejor(t, p.resumen) * PESOS.resumen, mejor(t, p.pagina) * PESOS.pagina) +
        // pequeño extra si también aparece en otros campos
        (mejor(t, p.titulo) > 0 && mejor(t, p.claves) > 0 ? 2 : 0)
      if (s > 0) {
        n++
        puntos += s
      }
    }
    if (!n) continue
    // la frase completa en el título o en una clave suma
    if (tokens.length > 1 && p.tituloTxt.includes(frase)) puntos += 6
    if (tokens.length > 1 && p.clavesTxt.includes(frase)) puntos += 5
    // las preguntas del FAQ, un poco por detrás de las secciones con la misma puntuación
    if (p.entrada.tipo === 'faq') puntos -= 0.5
    if (p.entrada.tipo !== 'faq' && DESTACADAS.has(p.entrada.ruta + '#' + p.entrada.seccion)) puntos += 5
    out.push({ r: { ...p.entrada, puntos }, n })
  }
  // primero las que casan con más tokens; después, por puntos
  out.sort((a, b) => b.n - a.n || b.r.puntos - a.r.puntos)
  return out.slice(0, max).map((x) => x.r)
}
