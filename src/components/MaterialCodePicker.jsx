import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { InventoryError, inventoryRepository } from '../repository.js'

export default function MaterialCodePicker({
    row,
    materialType,
    field = 'materialCode',
    t,
    onPick,
    onInputChange,
}) {
    const listId = useId()
    const [query, setQuery] = useState('')
    const [position, setPosition] = useState(null)
    const [matches, setMatches] = useState([])
    const [message, setMessage] = useState('')
    const [activeIndex, setActiveIndex] = useState(-1)
    const open = position !== null
    const showOptions = open && matches.length > 0

    useEffect(() => {
        const term = query.trim()
        if (!open || !materialType) return

        let stale = false

        const timer = setTimeout(async () => {
            try {
                const results = await inventoryRepository.searchMaterials({
                    query: term,
                    materialType,
                    field,
                })
                if (stale) return

                setMatches(results)
                setMessage(results.length ? '' : 'notFound')
            } catch (cause) {
                if (stale) return

                setMessage(cause instanceof InventoryError ? cause.key : 'storageUnavailable')
            }
        }, term ? 250 : 0)

        return () => {
            stale = true
            clearTimeout(timer)
        }
    }, [open, query, materialType, field])

    useEffect(() => {
        if (!open) return

        function closeOnMove(event) {
            if (event.target instanceof Element && event.target.closest('.material-suggestions')) return
            setPosition(null)
        }

        window.addEventListener('scroll', closeOnMove, true)
        window.addEventListener('resize', closeOnMove)
        return () => {
            window.removeEventListener('scroll', closeOnMove, true)
            window.removeEventListener('resize', closeOnMove)
        }
    }, [open, listId])
    function openOptions(input) {
        const rect = input.getBoundingClientRect()
        const viewportWidth = document.documentElement.clientWidth
        const nameInput = field === 'materialCode'
            ? input.closest('tr')?.querySelector('.material-name-cell input')
            : null
        const nameRect = nameInput?.getBoundingClientRect()

        const preferredWidth = nameRect ? nameRect.right - rect.left + 12 : rect.width
        const width = Math.min(Math.max(420, preferredWidth), viewportWidth - 16)
        const left = Math.max(8, Math.min(rect.left, viewportWidth - width - 8))
        const nameOffset = nameRect ? nameRect.left - left : 128
        const nameColumnStart = nameOffset >= 115 && width - nameOffset >= 145
            ? nameOffset
            : 128

        setPosition({
            top: rect.bottom + 4,
            left,
            width,
            '--material-name-offset': `${nameColumnStart}px`,
        })
    }
    function changeQuery(event) {
        const input = event.currentTarget


        setQuery(input.value)
        setMatches([])
        setMessage('')
        setActiveIndex(-1)
        openOptions(input)
        if (onInputChange) onInputChange(input.value)
        else if (row.materialId != null) onPick(null)
    }

    function choose(item) {
        onPick(item)
        setQuery('')
        setMatches([])
        setMessage('')
        setActiveIndex(-1)
        setPosition(null)
    }

    function handleKeyDown(event) {
        if (event.nativeEvent.isComposing) return

        if (event.key === 'Escape' && open) {
            event.preventDefault()
            setPosition(null)
            return
        }
        if (!showOptions) return

        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            const step = event.key === 'ArrowDown' ? 1 : -1
            setActiveIndex(index => {
                if (index === -1) return step === 1 ? 0 : matches.length - 1
                return (index + step + matches.length) % matches.length
            })
        } else if (event.key === 'Enter' && activeIndex >= 0) {
            event.preventDefault()
            choose(matches[activeIndex])
        }
    }

    return (
        <>
            <input
                className="cell-input"
                type="text"
                role="combobox"
                aria-label={t(field)}
                aria-autocomplete="list"
                aria-expanded={showOptions}
                aria-controls={showOptions ? listId : undefined}
                aria-activedescendant={showOptions && activeIndex >= 0
                    ? `${listId}-${activeIndex}`
                    : undefined}
                autoComplete="off"
                value={onInputChange || row.materialId != null ? (row[field] ?? '') : query}
                onFocus={event => openOptions(event.currentTarget)}
                onClick={event => openOptions(event.currentTarget)}
                onChange={changeQuery}
                onKeyDown={handleKeyDown}
                onBlur={() => {
                    setQuery('')
                    setMatches([])
                    setMessage('')
                    setActiveIndex(-1)
                    setPosition(null)
                }}
            />

            {open && (matches.length > 0 || message) && createPortal(
                <div className="material-suggestions" style={position}>
                    {showOptions ? (
                        <ul id={listId} role="listbox" aria-label={t(field)}>
                            {matches.map((item, index) => (
                                <li
                                    key={item.materialId}
                                    id={`${listId}-${index}`}
                                    role="option"
                                    aria-selected={activeIndex === index}
                                    onMouseDown={event => event.preventDefault()}
                                    onClick={() => choose(item)}
                                >
                                    <span className="material-suggestion-code">{item.materialCode}</span>
                                    {item.materialName && (
                                        <span className="material-suggestion-name">{item.materialName}</span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="material-suggestions-message" role="status">
                            {t(message)}
                        </div>
                    )}
                </div>,
                document.body,
            )}
        </>
    )
}