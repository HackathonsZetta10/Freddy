/**
 * Demo en vivo · pantalla «¿Cómo te llamamos?» (#/app/vivo), a la que lleva el QR de la pantalla Demo Day.
 * Alias sugerido (generarAlias) con botón 🔄, «Entrar» y «Entrar como invitado» (alias automático, sin mirar el campo).
 * registrarAlias → entrarVivo(alias) → sessionStorage 'pj-ticket' → /app/pasajero (sin pasar por el localizador).
 * Sin Supabase configurado (modo local) muestra un aviso con enlace a la app en modo local.
 */
import './pasajero.css'
import { FormEvent, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { ProtoChrome } from '../shared'
import { aliasDeTicket, entrarVivo, esTicketVivo } from '../store'
import { MAX_ALIAS, generarAlias, hayVivo, limpiarAlias, registrarAlias } from '../vivo'
import { LANGS, Lang, makeT } from './i18n'
import { BarcoSVG, Olas, PI, vibrar } from './ui'
import { ls, ss } from './ctx'

type Aviso = { tipo: 'taken'; alias: string } | { tipo: 'invalid' } | { tipo: 'net' } | null

function idiomaInicial(): Lang {
  const g = ss.get('pj-lang')
  if (g === 'es' || g === 'en' || g === 'de') return g
  const n = (typeof navigator !== 'undefined' ? navigator.language || 'es' : 'es').toLowerCase()
  return n.startsWith('en') ? 'en' : n.startsWith('de') ? 'de' : 'es'
}

export default function Alias() {
  const navigate = useNavigate()
  const [lang, setLang] = useState<Lang>(idiomaInicial)
  const t = makeT(lang)
  const [alias, setAlias] = useState(() => generarAlias())
  const [aviso, setAviso] = useState<Aviso>(null)
  const [entrando, setEntrando] = useState(false)
  const enCurso = useRef(false) // evita dobles envíos aunque el estado aún no se haya pintado
  const vivo = hayVivo()
  const previo = ss.get('pj-ticket')
  const aliasPrevio = esTicketVivo(previo) ? aliasDeTicket(previo) : null

  const irAlPasajero = (a: string) => {
    const ticket = entrarVivo(a)
    ss.set('pj-ticket', ticket)
    ss.set('pj-lang', lang)
    // sesión nueva: sin carrito ni bonos de un billete anterior
    ss.del('pj-cart')
    ss.del('pj-bono')
    ss.del('pj-bonos-fis')
    vibrar(15)
    navigate('/app/pasajero')
  }

  /** Registra el alias y entra. Con `invitado`, si está repetido reintenta solo con otro generado (hasta 3 intentos). */
  const entrar = async (invitado: boolean) => {
    if (enCurso.current) return
    enCurso.current = true
    setEntrando(true)
    setAviso(null)
    try {
      let a = invitado ? generarAlias() : alias
      for (let intento = 0; intento < (invitado ? 3 : 1); intento++) {
        const limpio = limpiarAlias(a)
        if (!limpio) {
          setAviso({ tipo: 'invalid' })
          vibrar([40, 50, 40])
          return
        }
        const r = await registrarAlias(limpio)
        if (r.ok) {
          irAlPasajero(limpio)
          return
        }
        if (r.motivo === 'repetido') {
          const otro = generarAlias(limpio)
          if (invitado && intento < 2) {
            a = otro
            continue
          }
          setAlias(otro)
          setAviso({ tipo: 'taken', alias: limpio })
        } else setAviso({ tipo: r.motivo === 'invalido' ? 'invalid' : 'net' })
        vibrar([40, 50, 40])
        return
      }
    } finally {
      enCurso.current = false
      setEntrando(false)
    }
  }

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    void entrar(false)
  }

  const textoAviso = aviso?.tipo === 'taken' ? t('al.taken', { a: aviso.alias }) : aviso?.tipo === 'invalid' ? t('al.invalid') : aviso?.tipo === 'net' ? t('al.net') : ''

  return (
    <MotionConfig reducedMotion="user">
      <div className={'fob fob-root pj-root' + (ls.get('pj-big') === '1' ? ' pj-big' : '') + (ls.get('pj-hc') === '1' ? ' pj-contrast' : '')}>
        <ProtoChrome titulo="Demo en vivo" />
        <div className="pj-stage">
          <div className="pj-phone">
            <div className="pj-welcome">
              <div className="pj-hero">
                <Olas className="pj-hero-waves" fondo="#f4f6f9" />
                <div className="pj-hero-lang" role="group" aria-label={t('w.lang')}>
                  {LANGS.map((l) => (
                    <button key={l.id} className={lang === l.id ? 'on' : ''} onClick={() => setLang(l.id)} aria-pressed={lang === l.id} aria-label={l.nombre}>
                      {l.label}
                    </button>
                  ))}
                </div>
                <motion.div className="pj-hero-ship" animate={{ y: [0, -4, 0], rotate: [-1.5, 1.5, -1.5] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}>
                  <BarcoSVG size={74} />
                </motion.div>
                <div className="pj-hero-text">
                  <span className="pj-eyebrow">Fred. Olsen Express</span>
                  <h1>{t('al.title')}</h1>
                  <span className="pj-club-seal">
                    <PI n="anchor" size={13} sw={2.2} />
                    <b>FredOnBoard</b> {t('club.seal')}
                  </span>
                </div>
              </div>

              <div className="pj-welcome-body">
                {!vivo ? (
                  <div className="pj-login fob-card" role="status">
                    <div className="pj-banner warn" style={{ marginTop: 0 }}>
                      <PI n="wifioff" size={18} />
                      <div>
                        <b>{t('al.off.t')}</b>
                        <br />
                        {t('al.off.b')}
                      </div>
                    </div>
                    <Link to="/app/pasajero" className="fob-btn primary block" style={{ textDecoration: 'none' }}>
                      {t('al.off.cta')}
                    </Link>
                  </div>
                ) : (
                  <form className="pj-login fob-card" onSubmit={enviar} aria-busy={entrando}>
                    <p className="pj-sub">{t('al.sub')}</p>
                    <label htmlFor="pj-alias" className="pj-label">
                      {t('al.label')}
                    </label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        id="pj-alias"
                        className={'pj-input' + (aviso && aviso.tipo !== 'net' ? ' bad' : '')}
                        style={{ flex: 1, minWidth: 0, letterSpacing: '.02em' }}
                        value={alias}
                        onChange={(e) => {
                          setAlias(e.target.value)
                          setAviso(null)
                        }}
                        maxLength={MAX_ALIAS}
                        autoComplete="off"
                        autoCapitalize="words"
                        spellCheck={false}
                        enterKeyHint="go"
                        disabled={entrando}
                        aria-invalid={!!aviso && aviso.tipo !== 'net'}
                        aria-describedby={aviso ? 'pj-alias-aviso' : undefined}
                      />
                      <button
                        type="button"
                        className="fob-btn ghost"
                        style={{ minWidth: 50, padding: 0, fontSize: 20 }}
                        onClick={() => {
                          setAlias((a) => generarAlias(a))
                          setAviso(null)
                          vibrar(8)
                        }}
                        disabled={entrando}
                        aria-label={t('al.new')}
                        title={t('al.new')}
                      >
                        <span aria-hidden>🔄</span>
                      </button>
                    </div>
                    <AnimatePresence>
                      {aviso && (
                        <motion.p id="pj-alias-aviso" role="alert" className="pj-error" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                          {textoAviso}
                        </motion.p>
                      )}
                    </AnimatePresence>
                    <button type="submit" className="fob-btn primary block" disabled={entrando || !alias.trim()}>
                      {entrando ? t('al.entering') : t('al.go')}
                    </button>
                    <button type="button" className="fob-btn ghost block" onClick={() => void entrar(true)} disabled={entrando}>
                      {t('al.guest')}
                    </button>
                    {aliasPrevio && (
                      <button type="button" className="fob-btn ghost block" onClick={() => navigate('/app/pasajero')} disabled={entrando}>
                        {t('al.resume', { a: aliasPrevio })}
                      </button>
                    )}
                  </form>
                )}
                <p className="pj-foot">{vivo ? t('al.foot') : t('w.foot')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  )
}
