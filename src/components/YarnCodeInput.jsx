import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Barcode, Search } from 'lucide-react'

const ROW_HEIGHT = 42
const MENU_HEIGHT = 252
const OVERSCAN = 4

export default function YarnCodeInput({
    kind = 'yarn',
    id, inputRef, value, disabled, t, onChange, onLookup,
}) {
    const listId = useId()
    const listRef = useRef(null)
    const [open, setOpen] = useState(false)
    const [draft, setDraft] = useState(null)
    const [result, setResult] = useState(null)
    const [active, setActive] = useState(-1)
    const [scrollTop, setScrollTop] = useState(0)

    const isGreige = kind === 'greige'
    const term = draft?.trim() ?? ''
    const query = isGreige ? '' : term
    const loaded = result?.kind === kind && result.query === query ? result : null
    const current = open && !disabled ? loaded : null
    const shouldFetch = !loaded && (
        isGreige || (open && !disabled && term.length <= 50)
    )
    const hasSelection = draft === null && Boolean(value.trim())

    const options = useMemo(() => {
        const codes = current?.codes ?? []
        if (!isGreige || !term) return codes

        const needle = term.toUpperCase()
        return codes.filter(code => code.toUpperCase().includes(needle))
    }, [current, isGreige, term])

    const virtual = options.length > 40
    const start = virtual
        ? Math.min(options.length, Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN))
        : 0
    const end = virtual
        ? Math.min(options.length, start + Math.ceil(MENU_HEIGHT / ROW_HEIGHT) + OVERSCAN * 2)
        : options.length
    const expanded = options.length > 0

    useEffect(() => {
        if (!shouldFetch) return

        const controller = new AbortController()
        const timer = setTimeout(async () => {
            try {
                const params = new URLSearchParams({ query })
                const response = await fetch(`/api/wip/${kind}/suggestions?${params}`, {
                    signal: controller.signal,
                })

                if (!response.ok) throw new Error('Suggestions request failed')

                const data = await response.json()
                if (!Array.isArray(data.codes)) throw new Error('Invalid suggestions response')

                if (!controller.signal.aborted) {
                    setResult({ kind, query, codes: data.codes })
                }
            } catch {
                if (!controller.signal.aborted) {
                    setResult({ kind, query, error: true })
                }
            }
        }, query ? 250 : 0)

        return () => {
            clearTimeout(timer)
            controller.abort()
        }
    }, [shouldFetch, kind, query])

    function openSuggestions() {
        if (loaded?.error) setResult(null)
        setOpen(true)
    }

    function close() {
        setOpen(false)
        setDraft(null)
        setActive(-1)
        setScrollTop(0)
        if (!isGreige) setResult(null)
    }

    function changeDraft(event) {
        const text = event.target.value
        setOpen(true)
        setDraft(text)

        if (text.trim() === term) return

        if (!isGreige) setResult(null)
        setActive(-1)
        setScrollTop(0)
        if (listRef.current) listRef.current.scrollTop = 0
    }

    function pick(code) {
        onChange(code)
        close()
    }

    function handleKeyDown(event) {
        if (event.nativeEvent.isComposing) return

        if (event.key === 'Escape') {
            close()
        } else if (event.key === 'Enter') {
            event.preventDefault()

            if (isGreige && active < 0) {
                const ticket = (draft ?? value).trim()
                if (ticket && event.currentTarget.form?.reportValidity()) {
                    close()
                    void onLookup(ticket)
                }
                return
            }

            const candidate = options[active] ?? options.find(
                code => code.toUpperCase() === term.toUpperCase(),
            )
            if (candidate) pick(candidate)
        } else if (expanded && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault()

            const step = event.key === 'ArrowDown' ? 1 : -1
            const next = active < 0
                ? (step > 0 ? 0 : options.length - 1)
                : (active + step + options.length) % options.length

            setActive(next)

            const list = listRef.current
            if (virtual && list) {
                const top = next * ROW_HEIGHT
                const bottom = top + ROW_HEIGHT

                if (top < list.scrollTop) {
                    list.scrollTop = top
                } else if (bottom > list.scrollTop + list.clientHeight) {
                    list.scrollTop = bottom - list.clientHeight
                }

                setScrollTop(list.scrollTop)
            } else {
                document.getElementById(`${listId}-${next}`)
                    ?.scrollIntoView({ block: 'nearest' })
            }
        }
    }

    return (
        <div className="scan-group" onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) close()
        }}>
            <div className="yarn-code-field">
                <Barcode size={18} className="scan-prefix" aria-hidden="true" />
                <input
                    id={id}
                    ref={inputRef}
                    value={draft ?? value}
                    disabled={disabled}
                    placeholder={t('scanPlaceholder')}
                    autoComplete="off"
                    spellCheck={false}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-busy={open && shouldFetch}
                    aria-expanded={expanded}
                    aria-controls={expanded ? listId : undefined}
                    aria-activedescendant={active >= start && active < end
                        ? `${listId}-${active}`
                        : undefined}
                    onFocus={openSuggestions}
                    onClick={openSuggestions}
                    onChange={changeDraft}
                    onKeyDown={handleKeyDown}
                />

                {expanded ? (
                    <ul
                        id={listId}
                        ref={listRef}
                        className="yarn-code-results"
                        role="listbox"
                        aria-label={t(isGreige ? 'ticket' : 'barcode')}
                        style={virtual ? { maxHeight: MENU_HEIGHT, paddingBlock: 0 } : undefined}
                        onScroll={virtual ? event => setScrollTop(event.currentTarget.scrollTop) : undefined}
                    >
                        {start > 0 && (
                            <li role="presentation" aria-hidden="true"
                                style={{ height: start * ROW_HEIGHT, padding: 0 }} />
                        )}
                        {options.slice(start, end).map((code, offset) => {
                            const index = start + offset

                            return (
                                <li
                                    key={code}
                                    id={`${listId}-${index}`}
                                    role="option"
                                    aria-selected={active === index}
                                    aria-posinset={index + 1}
                                    aria-setsize={options.length}
                                    style={virtual ? {
                                        height: ROW_HEIGHT,
                                        boxSizing: 'border-box',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                    } : undefined}
                                    onMouseDown={event => event.preventDefault()}
                                    onClick={() => pick(code)}
                                >
                                    {code}
                                </li>
                            )
                        })}
                        {end < options.length && (
                            <li role="presentation" aria-hidden="true"
                                style={{ height: (options.length - end) * ROW_HEIGHT, padding: 0 }} />
                        )}
                    </ul>
                ) : current && (
                    <div className="yarn-code-results yarn-code-message" role="status">
                        {t(current.error ? 'yarnLookupFailed' : 'notFound')}
                    </div>
                )}
            </div>

            <button
                className="button primary"
                type="button"
                disabled={disabled || !hasSelection}
                onClick={() => {
                    if (inputRef.current?.form?.reportValidity()) void onLookup(value)
                }}
            >
                <Search size={16} />{t('find')}
            </button>
        </div>
    )
}