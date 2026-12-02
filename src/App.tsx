import { NavLink, Navigate, Route, Routes, Link, useLocation } from 'react-router-dom'
import { useEffect, useRef, useState, lazy, Suspense, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import Hub from './pages/Hub'
import BenchmarkHome from './pages/BenchmarkHome'
import Datos from './pages/Datos'
import BenchmarkPage from './pages/BenchmarkPage'
import Ranking from './pages/Ranking'
import Retos from './pages/Retos'
import Simulador from './pages/Simulador'
import Metodologia from './pages/Metodologia'
import Implementacion from './pages/Implementacion'
import Comunicacion from './pages/Comunicacion'
import Piloto from './pages/Piloto'
import Roadmap from './pages/Roadmap'
import Journey from './pages/Journey'
import Stack from './pages/Stack'
import AppPrototipo from './app/AppPrototipo'
// El prototipo se carga aparte para que la web siga siendo ligera
const ProtoShell = lazy(() => import('./proto/ProtoShell'))
// Demo Day también va aparte: usa el store del prototipo y el cliente de Supabase
const DemoDay = lazy(() => import('./pages/DemoDay'))
// La presentación del Demo Day también va aparte, a pantalla completa
const Presentacion = lazy(() => import('./presentacion/Presentacion'))
import { NAV_GRUPOS, enRutas, type NavGrupo } from './data/navegacion'
import Icon from './components/Icon'
import Buscador, { IrASeccion } from './components/Buscador'

// Subnavegación de «Benchmark» (grupo Evidencia)
const BENCH_LINKS = [
  ['/benchmark', 'Resumen'],
  ['/datos', 'Datos Bajamar'],
  ['/benchmark/A', 'A · Navieras'],
  ['/benchmark/B', 'B · Click & Collect'],
  ['/ranking', 'Ranking y radar'],
  ['/retos', 'Del benchmark a la solución'],
  ['/simulador', 'Simulador'],
  ['/metodologia', 'Metodología'],
] as const
/** Botón flotante para volver arriba: aparece al bajar un poco por la página. */
function VolverArriba() {
  const [ver, setVer] = useState(false)
  useEffect(() => {
    const f = () => setVer(window.scrollY > 600)
    f()
    window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])
  const subir = () => {
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reducir ? 'auto' : 'smooth' })
  }
  return (
    <button type="button" className={`to-top${ver ? ' on' : ''}`} onClick={subir} aria-label="Volver arriba" title="Volver arriba" tabIndex={ver ? 0 : -1}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 19V5M5 12l7-7 7 7" />
      </svg>
    </button>
  )
}

const BENCH_PATHS = ['/benchmark', '/datos', '/ranking', '/retos', '/simulador', '/metodologia']

/** ¿Este enlace del menú es la página actual? (Equipo es una sección de Inicio: /?s=equipo) */
function itemActivo(to: string, pathname: string, search: string) {
  const [ruta, query] = to.split('?')
  if (query) return pathname === ruta && new URLSearchParams(search).get('s') === new URLSearchParams(query).get('s')
  if (ruta === '/benchmark') return pathname === '/benchmark'
  return pathname === ruta || pathname.startsWith(ruta + '/')
}

/** Desplegable de un grupo del menú (patrón «disclosure»: botón + lista de enlaces). */
function MenuGrupo({
  grupo,
  abierto,
  activo,
  hover,
  onAbrir,
  onCerrar,
}: {
  grupo: NavGrupo
  abierto: boolean
  activo: boolean
  hover: boolean
  onAbrir: () => void
  onCerrar: () => void
}) {
  const { pathname, search } = useLocation()
  const panelRef = useRef<HTMLUListElement>(null)
  const timer = useRef<number>()
  // ¿Lo abrió el ratón al pasar? Así el primer clic no lo cierra justo después de abrirse
  const porHover = useRef(false)
  const panelId = `nav-panel-${grupo.id}`

  const enlaces = () => Array.from(panelRef.current?.querySelectorAll<HTMLAnchorElement>('a') ?? [])
  const enfocar = (i: number) => {
    // Si el panel acaba de abrirse, se pinta en el siguiente fotograma
    requestAnimationFrame(() => {
      const ls = enlaces()
      if (ls.length) ls[(i + ls.length) % ls.length].focus()
    })
  }
  const onKeyBtn = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      onAbrir()
      enfocar(e.key === 'ArrowDown' ? 0 : -1)
    }
  }
  const onKeyPanel = (e: ReactKeyboardEvent) => {
    const i = enlaces().indexOf(document.activeElement as HTMLAnchorElement)
    const destino = ({ ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 } as Record<string, number>)[e.key]
    if (destino !== undefined) {
      e.preventDefault()
      enfocar(destino)
    }
  }
  // Escritorio: se abre al pasar el ratón y se cierra con un pequeño margen al salir
  const entrar = () => {
    if (!hover) return
    window.clearTimeout(timer.current)
    if (!abierto) porHover.current = true
    onAbrir()
  }
  const salir = () => {
    if (!hover) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(onCerrar, 160)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <li
      className={`nav-grupo${abierto ? ' open' : ''}`}
      onMouseEnter={entrar}
      onMouseLeave={salir}
      onBlur={(e) => {
        // Al salir del grupo con Tab, se cierra
        if (abierto && !e.currentTarget.contains(e.relatedTarget as Node | null)) onCerrar()
      }}
    >
      <button
        type="button"
        className={`nav-btn${activo ? ' active' : ''}`}
        aria-expanded={abierto}
        aria-haspopup="true"
        aria-controls={panelId}
        onClick={() => {
          if (abierto && !porHover.current) onCerrar()
          else onAbrir()
          porHover.current = false
        }}
        onKeyDown={onKeyBtn}
      >
        {grupo.titulo}
        <svg className="nav-chev" width="10" height="10" viewBox="0 0 12 12" aria-hidden>
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <ul id={panelId} ref={panelRef} className={`nav-panel${grupo.items.length > 4 ? ' wide' : ''}`} hidden={!abierto} onKeyDown={onKeyPanel}>
        {grupo.items.map((it) => {
          const actual = itemActivo(it.to, pathname, search)
          return (
            <li key={it.to}>
              <Link to={it.to} className={actual ? 'active' : undefined} aria-current={actual ? 'page' : undefined} onClick={onCerrar}>
                <span className="nav-item-t">{it.titulo}</span>
                <span className="nav-item-d">{it.desc}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </li>
  )
}

/** Cabecera: marca (→ Inicio), cuatro menús desplegables, hueco del buscador y Demo Day. En móvil, botón hamburguesa. */
function Cabecera() {
  const location = useLocation()
  const { pathname, search } = location
  const [abierto, setAbierto] = useState<string | null>(null)
  const [movil, setMovil] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const burgerRef = useRef<HTMLButtonElement>(null)

  // Apertura al pasar el ratón solo con puntero fino y pantalla ancha (escritorio)
  const [hover, setHover] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 761px)')
    const f = () => setHover(mq.matches)
    f()
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])

  // Al navegar se cierra todo
  useEffect(() => {
    setAbierto(null)
    setMovil(false)
  }, [location.key])

  // Esc (devuelve el foco al botón) y clic fuera
  useEffect(() => {
    if (!abierto && !movil) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (abierto) {
        headerRef.current?.querySelector<HTMLButtonElement>(`[aria-controls="nav-panel-${abierto}"]`)?.focus()
        setAbierto(null)
      } else {
        setMovil(false)
        burgerRef.current?.focus()
      }
    }
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setAbierto(null)
        setMovil(false)
      }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown, { passive: true })
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
    }
  }, [abierto, movil])

  const enBenchmark = enRutas(pathname, BENCH_PATHS)

  return (
    <header className="topbar" ref={headerRef}>
      <div className="topbar-inner">
        <Link to="/" className="brand" aria-label="Shiro · FredOnBoard: ir a Inicio">
          <span className="brand-mark">
            <Icon name="anchor" size={18} />
          </span>
          <span>
            Shiro<small>FredOnBoard · Zetta10</small>
          </span>
        </Link>
        <nav className="nav" aria-label="Principal">
          <ul className="nav-grupos">
            {NAV_GRUPOS.map((g) => (
              <MenuGrupo
                key={g.id}
                grupo={g}
                abierto={abierto === g.id}
                activo={enRutas(pathname, g.rutas)}
                hover={hover}
                onAbrir={() => setAbierto(g.id)}
                onCerrar={() => setAbierto((a) => (a === g.id ? null : a))}
              />
            ))}
          </ul>
          <Buscador />
          <NavLink to="/demoday" className={({ isActive }) => `nav-proto${isActive ? ' active' : ''}`}>
            Demo Day
          </NavLink>
        </nav>
        <button
          ref={burgerRef}
          type="button"
          className="nav-burger"
          aria-expanded={movil}
          aria-haspopup="true"
          aria-controls="nav-movil"
          aria-label={movil ? 'Cerrar menú' : 'Abrir menú'}
          onClick={() => setMovil((m) => !m)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            {movil ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      <div id="nav-movil" className="nav-movil" hidden={!movil}>
        {NAV_GRUPOS.map((g) => (
          <section key={g.id} className="nav-movil-grupo" aria-labelledby={`nav-movil-${g.id}`}>
            <h2 id={`nav-movil-${g.id}`} className={enRutas(pathname, g.rutas) ? 'active' : undefined}>
              {g.titulo}
            </h2>
            <ul>
              {g.items.map((it) => {
                const actual = itemActivo(it.to, pathname, search)
                return (
                  <li key={it.to}>
                    <Link to={it.to} className={actual ? 'active' : undefined} aria-current={actual ? 'page' : undefined} onClick={() => setMovil(false)}>
                      {it.titulo}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        <Link to="/demoday" className={`nav-proto nav-movil-demo${pathname === '/demoday' ? ' active' : ''}`} onClick={() => setMovil(false)}>
          Demo Day
        </Link>
      </div>
      {enBenchmark && (
        <div className="subnav">
          <div className="subnav-inner">
            {BENCH_LINKS.map(([to, label]) => (
              <NavLink key={to} to={to} end>
                {label}
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </header>
  )
}

export default function App() {
  const location = useLocation()
  const { pathname, search } = location
  // Al navegar: arriba del todo, o a la sección indicada con ?s=<id> (lo hace <IrASeccion />, más abajo)

  // El prototipo se ejecuta a pantalla completa, sin la cabecera ni el pie de la web
  if (pathname.startsWith('/app/')) {
    return (
      <Routes>
        <Route
          path="/app/*"
          element={
            <Suspense fallback={<div style={{ padding: 40, fontFamily: 'Open Sans, sans-serif', color: '#0b3478' }}>Cargando FredOnBoard…</div>}>
              <ProtoShell />
            </Suspense>
          }
        />
      </Routes>
    )
  }

  // La presentación se proyecta a pantalla completa, sin la cabecera ni el pie de la web
  if (pathname === '/presentacion') {
    return (
      <Routes>
        <Route
          path="/presentacion"
          element={
            <Suspense fallback={<div style={{ padding: 40, fontFamily: 'Open Sans, sans-serif', color: '#0b3478' }}>Cargando presentación…</div>}>
              <Presentacion />
            </Suspense>
          }
        />
      </Routes>
    )
  }

  return (
    <>
      <Cabecera />
      <main>
        <Routes>
          <Route path="/" element={<Hub />} />
          <Route path="/benchmark" element={<BenchmarkHome />} />
          <Route path="/benchmark/:key" element={<BenchmarkPage />} />
          <Route path="/datos" element={<Datos />} />
          <Route path="/ranking" element={<Ranking />} />
          <Route path="/retos" element={<Retos />} />
          <Route path="/simulador" element={<Simulador />} />
          <Route path="/metodologia" element={<Metodologia />} />
          <Route path="/implementacion" element={<Implementacion />} />
          <Route path="/comunicacion" element={<Comunicacion />} />
          <Route path="/journey" element={<Journey />} />
          <Route path="/prototipo/*" element={<AppPrototipo />} />
          <Route
            path="/demoday"
            element={
              <Suspense fallback={<p className="muted">Cargando Demo Day…</p>}>
                <DemoDay />
              </Suspense>
            }
          />
          <Route path="/piloto" element={<Piloto />} />
          <Route path="/futuro" element={<Roadmap />} />
          <Route path="/stack" element={<Stack />} />
          <Route path="/faq" element={<Navigate to="/stack" replace />} />
          <Route path="*" element={<Hub />} />
        </Routes>
      </main>
      <footer className="footer">
        <div className="footer-logos">
          <span>Reto propuesto por</span>
          <img src="logos/fred-olsen-express.png" alt="Fred. Olsen Express" height={44} />
          <span>en el marco de</span>
          <img src="logos/talento-canario.png" alt="Talento Canario" height={34} />
        </div>
        FredOnBoard · Click &amp; Collect a bordo para Fred. Olsen Express · Equipo Shiro, talento canario en Zetta10.
        <br />
        Benchmark elaborado con fuentes públicas (octubre 2026) y datos facilitados por la organización. Las cifras de proveedores se indican como tales.
      </footer>
      <VolverArriba />
      <IrASeccion />
    </>
  )
}
