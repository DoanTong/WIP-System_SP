import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { KINDS, labelFields, makeTranslator, numberFields } from './domain.js'
import EntryView from './components/EntryView.jsx'
import HistoryView from './components/HistoryView.jsx'
import { CheckCircle2, CircleAlert, CircleX, Globe2, Layers3, X } from 'lucide-react'

const historyLinks = KINDS.slice(0, 3)
const navigation = [
  ...historyLinks.map(kind => ({ view: 'entry', kind, label: kind + 'Nav' })),
  ...historyLinks.map(kind => ({ view: 'history', kind, label: kind + 'History' })),
  { view: 'entry', kind: 'other', label: 'otherNav' },
]

function locationRoute() {
  const [, view, kind] = window.location.hash.split('/')
  return navigation.find(link => link.view === view && link.kind === kind) ?? navigation[0]
}

function initialLanguage() {
  try {
    return localStorage.getItem('spower-ui-language') === 'zh' ? 'zh' : 'vi'
  } catch {
    return 'vi'
  }
}

export default function App() {
  const [route, setRoute] = useState(locationRoute)
  const [visited, setVisited] = useState(() => new Set([locationRoute()]))
  const [language, setLanguage] = useState(initialLanguage)
  const nav = useRef(null)
  const t = useMemo(() => makeTranslator(language), [language])
  const locale = language === 'zh' ? 'zh-CN' : 'vi-VN'
  const displayNumber = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }), [locale])
  const displayTime = useMemo(() => new Intl.DateTimeFormat(locale, {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
  }), [locale])

  function format(value, key) {
    if (value == null || value === '') return '—'
    if (labelFields.has(key)) return t(value)
    if (numberFields.has(key) && Number.isFinite(Number(value))) return displayNumber.format(value)
    if (key === 'operatedDate') {
      return new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'Asia/Ho_Chi_Minh',
      }).format(new Date(value))
    }
    if (['createdAt', 'operatedAt', 'confirmedAt'].includes(key)) {
      const date = new Date(value)
      if (!Number.isNaN(date.getTime())) return displayTime.format(date)
    }
    return value
  }

  useEffect(() => {
    const updateRoute = () => {
      const next = locationRoute()
      setRoute(next)
      setVisited(previous => previous.has(next) ? previous : new Set([...previous, next]))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', updateRoute)
    return () => window.removeEventListener('hashchange', updateRoute)
  }, [])

  useEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-Hans' : 'vi'
    try {
      localStorage.setItem('spower-ui-language', language)
    } catch {
      // The selected language still applies to the current session.
    }
  }, [language])

  useLayoutEffect(() => {
    const strip = nav.current
    const active = strip?.querySelector('[aria-current="page"]')
    if (!active) return
    const container = strip.getBoundingClientRect()
    const tab = active.getBoundingClientRect()
    if (tab.left < container.left) strip.scrollLeft += tab.left - container.left - 8
    else if (tab.right > container.right) strip.scrollLeft += tab.right - container.right + 8
  }, [route, language])

  const dialog = useRef(null)
  const pendingPrompt = useRef(null)
  const [confirmation, setConfirmation] = useState(null)

  function ask(title, description, danger = false, detail = '') {
    if (pendingPrompt.current) return Promise.resolve(false)
    return new Promise(resolve => {
      pendingPrompt.current = resolve
      setConfirmation({ title, description, danger, detail })
    })
  }

  useLayoutEffect(() => {
    if (confirmation && !dialog.current.open) dialog.current.showModal()
  }, [confirmation])

  function closePrompt(result) {
    if (dialog.current?.open) dialog.current.close()
    setConfirmation(null)
    const resolve = pendingPrompt.current
    pendingPrompt.current = null
    resolve?.(result)
  }

  const [toast, setToast] = useState(null)
  const timer = useRef(null)

  function notify(message, type = 'success') {
    clearTimeout(timer.current)
    setToast({ message, type })
    timer.current = setTimeout(() => setToast(null), 4200)
  }

  const ToastIcon = {
    success: CheckCircle2,
    warning: CircleAlert,
    error: CircleX,
  }[toast?.type] ?? CheckCircle2



  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="topbar">
          <a className="brand" href="#/entry/yarn">
            <span className="brand-mark"><Layers3 size={21} strokeWidth={2.3} /></span>
            <span><strong>S.POWER</strong><span>{t('appTitle')}</span></span>
          </a>
          <div className="topbar-actions">
            <label className="language-control" title={t('language')}>
              <Globe2 size={16} />
              <select value={language} onChange={event => setLanguage(event.target.value)} aria-label={t('language')}>
                <option value="vi">Tiếng Việt</option>
                <option value="zh">简体中文</option>
              </select>
            </label>
          </div>
        </div>

        <nav ref={nav} className="nav-strip" aria-label={t('appTitle')}>
          {navigation.map(link => (
            <a key={link.view + '/' + link.kind} href={'#/' + link.view + '/' + link.kind}
              aria-current={route === link ? 'page' : undefined}>
              {t(link.label)}
            </a>
          ))}
        </nav>
      </header>

      <main className="workspace">
        {navigation.filter(link => visited.has(link)).map(link => {
          const View = link.view === 'entry' ? EntryView : HistoryView
          return (
            <div key={link.view + '/' + link.kind} style={{ display: route === link ? 'contents' : 'none' }}>
              <View kind={link.kind} translate={t} format={format} notify={notify} ask={ask} />
            </div>
          )
        })}
      </main>

      {toast && (
        <div
          className={`toast toast-${toast.type}`}
          role={toast.type === 'error' ? 'alert' : 'status'}
        >
          <ToastIcon size={20} aria-hidden="true" />
          <span>{t(toast.message)}</span>
          <button
            className="toast-close"
            type="button"
            aria-label={t('cancel')}
            onClick={() => setToast(null)}
          >
            <X size={17} />
          </button>
        </div>
      )}
      <dialog ref={dialog} className="confirm-dialog" aria-labelledby="dialog-title" onCancel={event => {
        event.preventDefault()
        closePrompt(false)
      }}>
        {confirmation && (
          <div>
            <div className={'dialog-icon' + (confirmation.danger ? ' dialog-danger' : '')}><CircleAlert size={25} /></div>
            <h2 id="dialog-title">{t(confirmation.title)}{confirmation.detail && <span> · {confirmation.detail}</span>}</h2>
            <p>{t(confirmation.description)}</p>
            <div className="dialog-actions">
              <button className="button" type="button" autoFocus onClick={() => closePrompt(false)}>{t('cancel')}</button>
              <button className={'button ' + (confirmation.danger ? 'danger-fill' : 'primary')} type="button" onClick={() => closePrompt(true)}>{t('confirm')}</button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  )
}
