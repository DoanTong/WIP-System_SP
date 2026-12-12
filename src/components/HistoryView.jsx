import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Columns3, Download, History, Pencil, Plus, RotateCcw, Save, Search, Trash2 } from 'lucide-react'
import { departments, editableHistory, historyColumns, historyField, numberFields } from '../domain.js'
import { InventoryError, inventoryRepository as repository } from '../repository.js'
import OtherExcelExport from './OtherExcelExport.jsx'
import { columnClass } from './EntryTable.jsx'
import EmptyState from './EmptyState.jsx'

const defaultFilters = () => ({ month: '', code: '', department: '', status: '' })
const codeFields = ['workOrder', 'productionOrder', 'ticket', 'vat', 'clothCode', 'yarnCode', 'materialCode']

function errorKey(cause) {
  return cause instanceof InventoryError ? cause.key : 'storageUnavailable'
}

export default function HistoryView({ kind, materialType, translate: t, format, notify, ask }) {
  const [inputs, setInputs] = useState(defaultFilters)
  const applied = useRef(defaultFilters())
  const [records, setRecords] = useState([])
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [checked, setChecked] = useState([])
  const [changes, setChanges] = useState({})
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const availableColumns = historyColumns[kind]
  const [columns, setColumns] = useState(() => availableColumns.filter(key => !['confirmedBy', 'confirmedAt', 'issued'].includes(key)))
  const limitRef = useRef(10)
  const lastRequest = useRef(0)

  const pages = Math.max(1, Math.ceil(records.length / limit))
  const offset = (page - 1) * limit
  const displayed = records.slice(offset, offset + limit)
  const selectable = displayed.filter(row => row.status === 'draft')
  const allSelected = selectable.length > 0 && selectable.every(row => checked.includes(row.id))
  const someSelected = selectable.some(row => checked.includes(row.id))
  const changedCount = Object.keys(changes).length
  const selected = records.filter(row => checked.includes(row.id))
  const hasSelectionEdits = checked.some(id => !!changes[id])

  const reload = useCallback(async () => {
    const request = ++lastRequest.current
    setLoading(true)
    try {
      const result = await repository.list(kind, { ...applied.current, materialType })
      if (request !== lastRequest.current) return
      setRecords(result)
      setPage(current => Math.min(current, Math.max(1, Math.ceil(result.length / limitRef.current))))
      const activeIds = new Set(result.filter(row => row.status === 'draft').map(row => row.id))
      setChecked(current => current.filter(id => activeIds.has(id)))
    } catch (cause) {
      if (request === lastRequest.current) setError(errorKey(cause))
    } finally {
      if (request === lastRequest.current) setLoading(false)
    }
  }, [kind, materialType])

  useEffect(() => {
    const stop = repository.subscribe(reload)
    void reload()
    return () => {
      lastRequest.current++
      stop()
    }
  }, [reload])

  function changeFilter(key, value) {
    setInputs(current => ({ ...current, [key]: value }))
  }

  function applyFilters(reset = false) {
    setError('')
    const next = reset ? defaultFilters() : inputs
    if (reset) setInputs(next)
    applied.current = { ...next }
    setChecked([])
    setPage(1)
    void reload()
  }

  function selectRow(id, enabled) {
    setChecked(current => enabled ? [...current, id] : current.filter(item => item !== id))
  }

  function selectPage(enabled) {
    const pageIds = selectable.map(row => row.id)
    setChecked(current => enabled ? [...new Set([...current, ...pageIds])] : current.filter(id => !pageIds.includes(id)))
  }

  function edit(row, key, value) {
    setError('')
    setChanges(current => {
      const previous = current[row.id]
      const patch = { id: row.id, version: previous?.version ?? row.version, changes: { ...previous?.changes } }
      if (String(row[key] ?? '') === value && row.version === patch.version) delete patch.changes[key]
      else patch.changes[key] = value
      const next = { ...current }
      if (Object.keys(patch.changes).length) next[row.id] = patch
      else delete next[row.id]
      return next
    })
  }

  function discard() {
    setChanges({})
    setError('')
    void reload()
  }

  async function saveChanges() {
    if (!changedCount || busy) return
    setBusy(true)
    setError('')
    try {
      await repository.edit(Object.values(changes))
      setChanges({})
      notify('changesSaved')
    } catch (cause) {
      setError(errorKey(cause))
    } finally {
      setBusy(false)
    }
  }

  async function act(action) {
    const target = selected.map(({ id, version }) => ({ id, version }))
    if (!target.length || busy || hasSelectionEdits) return
    const deleting = action === 'remove'
    if (!await ask(deleting ? 'delete' : 'confirm', deleting ? 'deleteHelp' : 'confirmHelp', deleting,
      target.length + ' ' + t('recordCount'))) return
    setBusy(true)
    setError('')
    try {
      await repository[action](target)
      const targetIds = new Set(target.map(row => row.id))
      setChecked(current => current.filter(id => !targetIds.has(id)))
      notify(deleting ? 'deleted' : 'confirmedMessage')
    } catch (cause) {
      setError(errorKey(cause))
    } finally {
      setBusy(false)
    }
  }

  function toggleColumn(key) {
    setColumns(current => {
      if (current.includes(key)) return current.length > 1 ? current.filter(id => id !== key) : current
      return availableColumns.filter(id => id === key || current.includes(id))
    })
  }

  // function exportRows() {
  //   downloadReport(records, columns, t, kind)
  //   notify('exported')
  // }

  function changeLimit(event) {
    const next = Number(event.target.value)
    limitRef.current = next
    setLimit(next)
    setPage(1)
  }

  return (
    <>
      {kind !== 'other' && (
        <div className="page-header">
          <div><h1>{t(kind + 'History')}</h1><p>{t('historyDescription')}</p></div>
          <a className="button primary" href={'#/entry/' + kind}><Plus size={17} />{t('add')}</a>
        </div>
      )}

      <section className="card filter-card">
        <header className="filter-heading"><h2>{t('filters')}</h2></header>
        <form className="filter-grid" onSubmit={event => {
          event.preventDefault()
          applyFilters()
        }}>
          <label className="field">
            <span>{t('month')}</span>
            <input value={inputs.month} onChange={event => changeFilter('month', event.target.value)} type="month" />
          </label>
          <label className="field">
            <span>{t(historyField[kind])}</span>
            <input value={inputs.code} onChange={event => changeFilter('code', event.target.value)}
              type="search" autoComplete="off" placeholder={t('codeFilterHelp')} />
          </label>
          {kind === 'dye' && (
            <label className="field">
              <span>{t('department')}</span>
              <select value={inputs.department} onChange={event => changeFilter('department', event.target.value)}>
                <option value="">{t('all')}</option>
                {departments.map(department => <option key={department} value={department}>{t(department)}</option>)}
              </select>
            </label>
          )}
          <label className="field">
            <span>{t('status')}</span>
            <select value={inputs.status} onChange={event => changeFilter('status', event.target.value)}>
              <option value="">{t('all')}</option>
              <option value="draft">{t('draft')}</option>
              <option value="confirmed">{t('confirmed')}</option>
            </select>
          </label>
          <div className="filter-actions">
            <button className="button primary" type="submit"><Search size={16} />{t('search')}</button>
            <button className="button" type="button" onClick={() => applyFilters(true)}><RotateCcw size={15} />{t('reset')}</button>
          </div>
        </form>
      </section>

      <section className="card history-card" aria-busy={loading}>
        <div className="card-heading table-heading">
          <div className="heading-icon muted-icon"><History size={20} /></div>
          <h2>{t(kind === 'other' ? 'otherRecords' : 'historySection')}</h2>
          <span className="count-label">{records.length} {t('recordCount')}</span>
        </div>
        <div className="history-toolbar">
          <div className="toolbar-group">
            <button className="button soft" disabled={!changedCount || busy} type="button" onClick={saveChanges}><Save size={16} />{t('saveChanges')}</button>
            <button className="button" disabled={!selected.length || busy || hasSelectionEdits} type="button" onClick={() => act('confirm')}><Check size={16} />{t('confirm')}</button>
            <button className="button danger" disabled={!selected.length || busy || hasSelectionEdits} type="button" onClick={() => act('remove')}><Trash2 size={16} />{t('delete')}</button>
            {changedCount > 0 && <button className="button ghost-button" disabled={busy} type="button" onClick={discard}>{t('discardChanges')}</button>}
          </div>
          <div className="toolbar-group">
            <OtherExcelExport
              kind={kind}
              month={inputs.month}
              department={inputs.department}
              t={t}
              format={format}
              notify={notify}
            />            <details className="column-picker">
              <summary className="button" aria-label={t('columns')} title={t('columns')}><Columns3 size={17} /><span>{t('columns')}</span></summary>
              <div className="column-options">
                {availableColumns.map(key => (
                  <label key={key}>
                    <input type="checkbox" checked={columns.includes(key)} disabled={columns.length === 1 && columns.includes(key)}
                      onChange={() => toggleColumn(key)} />
                    {t(key)}
                  </label>
                ))}
              </div>
            </details>
          </div>
        </div>
        {error && <p className="field-error form-error" role="alert">{t(error)}</p>}
        {changedCount > 0 && <div className="edit-alert" role="status">{t('unsaved')} · {changedCount} {t('itemCount')}</div>}
        <div className="table-scroll history-scroll">
          <table className="data-table history-table">
            <thead>
              <tr>
                <th scope="col" className="check-cell">
                  <input type="checkbox" aria-label={t('selectPage')} disabled={!selectable.length || busy}
                    checked={allSelected} ref={input => { if (input) input.indeterminate = someSelected && !allSelected }}
                    onChange={event => selectPage(event.target.checked)} />
                </th>
                <th scope="col" className="index-cell">#</th>
                {columns.map(key => (
                  <th key={key} scope="col" className={columnClass(key)}>
                    <span className="column-title">
                      {editableHistory[kind].includes(key) && <Pencil size={13} className="edit-icon" />}{t(key)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            {displayed.length > 0 && (
              <tbody>
                {displayed.map((row, index) => {
                  const rowNumber = offset + index + 1
                  return (
                    <tr key={row.id} className={checked.includes(row.id) ? 'selected-row' : undefined}>
                      <td className="check-cell">
                        <input type="checkbox" aria-label={t('row') + ' ' + rowNumber} checked={checked.includes(row.id)}
                          disabled={row.status !== 'draft' || busy} onChange={event => selectRow(row.id, event.target.checked)} />
                      </td>
                      <td className="index-cell">{rowNumber}</td>
                      {columns.map(key => {
                        const numeric = numberFields.has(key)
                        const canEdit = row.status === 'draft' && editableHistory[kind].includes(key)
                        const value = changes[row.id]?.changes[key]
                        return (
                          <td key={key} className={columnClass(key)}>
                            {canEdit ? (
                              <input className={['cell-input', value !== undefined && 'dirty', numeric && 'quantity-input'].filter(Boolean).join(' ')}
                                aria-label={t(key) + ' · ' + rowNumber} type={numeric ? 'number' : 'text'}
                                min={numeric ? 0 : undefined} step={numeric ? 'any' : undefined}
                                value={value ?? row[key] ?? ''} disabled={busy}
                                onChange={event => edit(row, key, event.target.value)}
                                onKeyDown={event => {
                                  if (event.key !== 'Enter') return
                                  event.preventDefault()
                                  void saveChanges()
                                }} />
                            ) : key === 'status' ? (
                              <span className={'badge badge-' + row.status}>{t(row.status)}</span>
                            ) : (
                              <span className={codeFields.includes(key) ? 'code-text' : undefined}>{format(row[key], key)}</span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            )}
          </table>
        </div>
        {!loading && !displayed.length && <EmptyState title={t('noRows')} description={t('noRecordsHelp')} />}
        <footer className="table-footer">
          <span>{records.length} {t('recordCount')}{checked.length > 0 && <> · {checked.length} {t('selected')}</>}</span>
          <div className="pagination">
            <label className="page-limit">
              <span>{t('rowsPerPage')}</span>
              <select value={limit} onChange={changeLimit}>
                {[5, 10, 25, 50].map(size => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <button className="button button-square" disabled={page <= 1} aria-label={t('prev')} type="button" onClick={() => setPage(current => current - 1)}><ChevronLeft size={17} /></button>
            <span>{page} / {pages}</span>
            <button className="button button-square" disabled={page >= pages} aria-label={t('next')} type="button" onClick={() => setPage(current => current + 1)}><ChevronRight size={17} /></button>
          </div>
        </footer>
      </section>
    </>
  )
}
