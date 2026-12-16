import { useRef, useState } from 'react'
import { Barcode, Check, ClipboardList, Layers3, MapPin, Minus, Plus, RotateCcw, Save, Search, Trash2 } from 'lucide-react'
import {
  departments, greigeColumns, localMonth, materialTypes, normalize, orderColumns, otherColumns,
  otherDepartments, scanField, scanHeading, validMonth, validQuantity, yarnColumns,
} from '../domain.js'
import { InventoryError, inventoryRepository as repository } from '../repository.js'
import EmptyState from './EmptyState.jsx'
import EntryTable from './EntryTable.jsx'
import OtherExcelExport from './OtherExcelExport.jsx'
import MaterialCodePicker from './MaterialCodePicker.jsx'
import YarnCodeInput from './YarnCodeInput.jsx'

const dyeFields = ['vat', 'dyeOrder', 'workOrder', 'productionOrder', 'clothCode', 'composition', 'factoryColor', 'customerColor', 'color']
const yarnFields = ['workOrder', 'clothCode', 'clothName']
const otherEditable = ['spec', 'quantity', 'unit', 'location', 'note']
const otherManualEditable = ['materialCode', 'materialName', ...otherEditable]

export default function EntryView({ kind, translate: t, format, notify, ask, account }) {
  const [materialType, setMaterialType] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [otherResults, setOtherResults] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dyeDepartment, setDyeDepartment] = useState('')
  const [checked, setChecked] = useState([])
  const [code, setCode] = useState('')
  const [loaded, setLoaded] = useState(null)
  const [month, setMonth] = useState(() => kind === 'dye' ? '' : localMonth())
  const [rows, setRows] = useState([])
  const [dirty, setDirty] = useState(false)
  const scanInput = useRef(null)
  const rowSeq = useRef(0)
  const isOther = kind === 'other'
  const usesMaterialCatalog = isOther && materialType === 'materialDye'
  const isDye = kind === 'dye'
  const canScan = !isDye || (validMonth(month) && departments.includes(dyeDepartment))

  const dyeContextChanged = isDye && !!loaded && (
    loaded.lookupContext?.month !== month ||
    loaded.lookupContext?.department !== dyeDepartment
  )

  const scanPending = !isOther && (
    kind === 'greige'
      ? !!normalize(code)
      : normalize(code) !== normalize(loaded?.code) || dyeContextChanged
  )

  const dyeDraft = isDye && !scanPending ? rows[0] : undefined
  const dyeLocked = !dyeDraft || busy
  const details = isDye ? dyeDraft : loaded?.details
  const sum = key => rows.reduce((total, row) => total + (Number(row[key]) || 0), 0)
  const completeWip = rows.length > 0 && rows.every(row => row.wip != null && row.wip !== '')
  const totals = [
    { key: 'totalIssued', value: loaded?.issued ?? sum('quantity') },
    { key: 'totalReceived', value: loaded?.received ?? null },
    { key: 'totalWip', value: dirty && completeWip ? sum('wip') : loaded?.wip ?? null },
  ]
  const otherRows = isOther && rows.length
    ? rows.map(row => ({
      ...row,
      status: 'draft',
      month,
      department: departmentFilter,
      createdBy: account?.username ?? '',
    }))
    : otherResults
  const barcodeId = 'barcode-input-' + kind
  const scanTitle = 'scan-title-' + kind

  function reportError(cause) {
    setError(cause instanceof InventoryError ? cause.key : 'storageUnavailable')
  }

  async function lookup(event, lookupCode = code) {
    event?.preventDefault()
    if (busy) return

    if (!canScan) {
      notify('dyeScanHelp', 'warning')
      return
    }

    setError('')
    if (!normalize(lookupCode)) {
      setError('emptyCode')
      scanInput.current?.focus()
      return
    }

    if (kind === 'yarn' && loaded &&
      normalize(lookupCode) === normalize(loaded.code)) {
      setCode(loaded.code)
      return
    }

    if (kind !== 'greige' && dirty && !await ask('find', 'discardEntryHelp')) return
    if (kind === 'yarn') setCode(lookupCode)
    setBusy(true)
    try {
      const lookupContext = isDye ? { month, department: dyeDepartment } : null
      const snapshot = isDye
        ? await repository.lookup(kind, lookupCode, lookupContext)
        : await repository.lookup(kind, lookupCode)
      if (kind === 'greige') {
        if (rows.some(row => row.id === snapshot.code)) {
          throw new InventoryError('duplicateScan')
        }
        setRows(previous => [...previous, { ...snapshot.details, id: snapshot.code }])
        setCode('')
        setDirty(true)
        scanInput.current?.focus()
      } else {
        if (isDye) {
          const issued = snapshot.details.issued ?? ''
          setRows([{ ...snapshot.details, department: dyeDepartment, issued, wip: issued }])
        } else {
          setRows(snapshot.items)
        }

        setLoaded({ ...snapshot, lookupContext })
        setCode(snapshot.code)
        setChecked([])
        setDirty(false)
      }
    } catch (cause) {
      reportError(cause)
    } finally {
      setBusy(false)
    }
  }

  function changeRow(index, key, value) {
    setRows(previous => previous.map((row, current) => current === index ? { ...row, [key]: value } : row))
    setDirty(true)
  }
  function selectMaterial(rowId, item) {
    setRows(previous => previous.map(row => row.id === rowId ? {
      ...row,
      materialId: item?.materialId ?? null,
      materialCode: item?.materialCode ?? '',
      materialName: item?.materialName ?? '',
      materialCategory: item?.materialCategory ?? '',
      spec: item?.spec ?? '',
      unit: item?.unit ?? '',
    } : row))
    setDirty(true)
    setError('')
  }
  function addRow() {
    const row = {
      id: 'new-' + Date.now() + '-' + rowSeq.current++,
      materialCode: '', materialName: '', spec: '', quantity: '', unit: '', location: '', note: '',
    }
    if (!rows.length) setChecked([])
    setRows(previous => [...previous, row])
    setDirty(true)
    setError('')
  }

  function stepDyeQuantity(key, delta) {
    const current = Number(dyeDraft[key]) || 0
    const next = Number((current + delta).toPrecision(15))
    changeRow(0, key, Math.max(0, next))
  }

  function clear() {
    setRows([])
    setChecked([])
    setLoaded(null)
    setCode('')
    setDirty(false)
    setError('')
  }

  async function clearEntry() {
    if (busy || (dirty && !await ask('clearEntry', 'discardEntryHelp', true))) return
    clear()
    if (!isOther) scanInput.current?.focus()
  }

  async function removeRows(ids) {
    if (busy || !ids.length) return

    const selection = new Set(ids)
    if (isOther && !rows.length) return removeOtherRecords(selection)
    if (!await ask('delete', 'deleteHelp', true)) return

    const remaining = rows.filter(row => !selection.has(row.id))
    setRows(remaining)
    setChecked(previous => previous.filter(id => !selection.has(id)))
    setDirty(remaining.length > 0)
    setError('')
  }
  async function removeOtherRecords(selection) {
    const target = otherResults
      .filter(row => row.status === 'draft' && selection.has(row.id))
      .map(({ id, version }) => ({ id, version }))

    if (!target.length || !await ask('delete', 'deleteHelp', true)) return

    setBusy(true)
    setError('')
    try {
      await repository.remove(target)
      setOtherResults(previous =>
        previous.filter(row => !selection.has(row.id) || row.status !== 'draft')
      )
      notify('deleted')
      await loadOtherResults()
    } catch (cause) {
      reportError(cause)
    } finally {
      setBusy(false)
    }
  }
  async function save() {
    if (busy || scanPending || !rows.length) return
    setError('')
    if (!validMonth(month)) {
      setError('invalidMonth')
      return
    }
    if (isDye && !normalize(dyeDraft.unit)) {
      setError('requiredFields')
      return
    }

    if (isDye && (!validQuantity(dyeDraft.issued) || !validQuantity(dyeDraft.wip))) {
      setError('invalidQuantity')
      return
    }

    if (usesMaterialCatalog && rows.some(row => row.materialId == null)) {
      notify('selectMaterialBeforeSave', 'warning')
      return
    }
    if (isOther && rows.some(row =>
      !normalize(row.materialCode) || !normalize(row.materialName) || !normalize(row.unit) || !validQuantity(row.quantity))) {
      setError('requiredFields')
      return
    }
    setBusy(true)
    try {
      const orderNumbers = [...new Set(
        (loaded?.orders ?? [])
          .map(order => String(order.productionOrder ?? '').trim())
          .filter(Boolean),
      )]

      const productionOrder = orderNumbers.length === 1 ? orderNumbers[0] : ''

      const entries = rows.map(({ id, ...row }) => ({
        ...row,
        kind,
        month,
        ...(kind === 'yarn' ? {
          workOrder: loaded?.details?.workOrder || String(code ?? '').trim(),
          productionOrder: row.productionOrder || productionOrder,
          unit: row.unit || 'KG',
        } : {}),
        ...(isOther ? { materialType, department: departmentFilter } : {}),
      }))
      await repository.create(entries)
      clear()
      notify('saved')

      if (isOther) {
        setOtherResults([])
        await loadOtherResults()
      } else {
        scanInput.current?.focus()
      }
    } catch (cause) {
      reportError(cause)
    } finally {
      setBusy(false)
    }
  }

  async function queryOther(event) {
    event.preventDefault()
    if (busy || !materialType || rows.length) return
    setBusy(true)
    setError('')
    try {
      await loadOtherResults()
    } catch (cause) {
      reportError(cause)
    } finally {
      setBusy(false)
    }
  }

  async function loadOtherResults() {
    setChecked([])
    setOtherResults(await repository.list('other', {
      materialType,
      month,
      department: departmentFilter,
    }))
  }

  function changeOtherFilter(setValue, value) {
    setValue(value)
    setOtherResults([])
    if (!rows.length) setChecked([])
    setError('')
  }

  async function changeOtherRecords(action) {
    if (busy || rows.length) return

    const target = otherResults
      .filter(row => row.status === 'draft' && checked.includes(row.id))
      .map(({ id, version }) => ({ id, version }))

    if (!target.length) return

    const deleting = action === 'remove'
    const accepted = await ask(
      deleting ? 'delete' : 'confirm',
      deleting ? 'deleteHelp' : 'confirmHelp',
      deleting,
    )
    if (!accepted) return

    setBusy(true)
    setError('')
    try {
      await repository[action](target)
      notify(deleting ? 'deleted' : 'confirmedMessage')
      await loadOtherResults()
    } catch (cause) {
      reportError(cause)
    } finally {
      setBusy(false)
    }
  }

  async function changeMaterial(event) {
    const value = event.target.value
    if (dirty && !await ask('switchMaterial', 'discardEntryHelp')) return
    setMaterialType(value)
    setOtherResults([])
    clear()
  }

  const deleteButton = className => (
    <button className={className} type="button" disabled={!checked.length || busy} onClick={() => removeRows(checked)}>
      <Trash2 size={16} />{t('delete')}{checked.length > 0 && ` (${checked.length})`}
    </button>
  )
  const scanMonthField = (
    <label className="field month-field">
      <span>{t('month')} <i>*</i></span>
      <input
        value={month}
        onChange={event => setMonth(event.target.value)}
        type="month"
        required
        disabled={isDye && busy}
      />
    </label>
  )
  return (
    <>
      <div className="page-header">
        <div>
          <h1>{t(kind + 'Page')}</h1>
          <p>{t(kind + 'Description')}</p>
        </div>
        <div className="header-actions">
          {rows.length > 0 && (
            <button className="button button-square" type="button" title={t('clearEntry')} aria-label={t('clearEntry')} disabled={busy} onClick={clearEntry}>
              <RotateCcw size={17} />
            </button>
          )}
          <button className="button primary" type="button" disabled={busy || !rows.length || scanPending} onClick={save}>
            <Save size={17} />{t('save')}
          </button>
        </div>
      </div>

      {!isOther && (
        <section className="card scan-card" aria-labelledby={scanTitle}>
          <div className="card-heading scan-heading">
            <div className="heading-icon"><Barcode size={21} /></div>
            <div>
              <h2 id={scanTitle}>{t(scanHeading[kind])}</h2>
              <p>{t('scanHelp')}</p>
            </div>
            {loaded && !scanPending && <span className="badge draft-match"><Check size={14} />{t('match')}</span>}
          </div>
          <form
            className={isDye ? 'scan-grid dye-scan-grid' : 'scan-grid'}
            onSubmit={lookup}
            noValidate={!canScan}
          >
            {isDye && scanMonthField}

            {isDye && (
              <label className="field">
                <span>{t('department')} <i>*</i></span>
                <select
                  value={dyeDepartment}
                  onChange={event => setDyeDepartment(event.target.value)}
                  disabled={busy}
                  required
                >
                  <option value="">{t('select')}</option>
                  {departments.map(department => (
                    <option key={department} value={department}>{t(department)}</option>
                  ))}
                </select>
              </label>
            )}

            <div className={isDye ? 'field dye-code-field' : 'field'}>
              <label htmlFor={barcodeId}>{t(scanField[kind])}</label>
              {(kind === 'yarn' || kind === 'greige' || (isDye && canScan)) ? (
                <YarnCodeInput
                  key={kind}
                  kind={kind}
                  id={barcodeId}
                  inputRef={scanInput}
                  value={code}
                  disabled={busy}
                  t={t}
                  onChange={setCode}
                  onLookup={selectedCode => lookup(null, selectedCode)}
                />
              ) : (
                <div className="scan-group">
                  <Barcode size={18} className="scan-prefix" />
                  <input
                    id={barcodeId}
                    ref={scanInput}
                    value={code}
                    onChange={event => setCode(event.target.value)}
                    onClick={() => {
                      if (!canScan) notify('dyeScanHelp', 'warning')
                    }}
                    readOnly={!canScan}
                    disabled={isDye && busy}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={t('scanPlaceholder')}
                  />
                  <button className="button primary" type="submit" disabled={busy}>
                    <Search size={16} />
                    {t('find')}
                  </button>
                </div>
              )}
            </div>

            {!isDye && scanMonthField}
          </form>
          {error && <p className="field-error" role="alert">{t(error)}</p>}

          {(kind === 'yarn' || kind === 'dye') && (
            <div className={'lookup-details' + (kind === 'dye' ? ' dye-lookup' : '')}>
              {(kind === 'yarn' ? yarnFields : dyeFields).map(key => (
                <div key={key} className="field">
                  <span>{t(key === 'color' ? 'dyeColor' : key)}</span>
                  <div className={'read-value' + (!['clothName', 'composition', 'color'].includes(key) ? ' code-text' : '')}>
                    {details?.[key] || '—'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {kind === 'yarn' && (
        <>
          <section className="card">
            <div className="card-heading table-heading">
              <div className="heading-icon muted-icon"><ClipboardList size={20} /></div>
              <h2>{t('orderDetails')}</h2>
              <span className="count-label">{loaded?.orders.length ?? 0} {t('orderCount')}</span>
            </div>
            <EntryTable rows={loaded?.orders ?? []} columns={orderColumns} translate={t} format={format} />
          </section>
          <section className="card yarn-lines">
            <div className="card-heading table-heading yarn-heading">
              <div className="heading-icon muted-icon"><Layers3 size={20} /></div>
              <h2>{t('yarnDetails')}</h2>
              <span className="count-label">{rows.length} {t('itemCount')}</span>
              <dl className="yarn-totals">
                {totals.map(item => (
                  <div key={item.key}>
                    <dt>{t(item.key)}</dt>
                    <dd>{format(item.value, 'quantity')}{item.value != null && <> <span>kg</span></>}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <EntryTable rows={rows} columns={yarnColumns} edits={['wip', 'location', 'note']}
              translate={t} format={format} onEdit={changeRow} />
          </section>
        </>
      )}

      {kind === 'greige' && (
        <section className="card">
          <div className="card-heading table-heading">
            <div className="heading-icon muted-icon"><ClipboardList size={20} /></div>
            <h2>{t('greigeDetails')}</h2>
            <span className="count-label">{rows.length} {t('itemCount')}</span>
            {deleteButton('button danger ml-auto')}
          </div>
          <EntryTable rows={rows} columns={greigeColumns} edits={['quantity', 'location', 'note']} checked={checked}
            selectable translate={t} format={format} onEdit={changeRow} onSelect={setChecked} />
        </section>
      )}

      {kind === 'dye' && (
        <section className="card dye-values">
          <div className="card-heading table-heading">
            <div className="heading-icon muted-icon"><MapPin size={20} /></div>
            <h2>{t('dyeDetails')}</h2>
          </div>
          {!dyeDraft && <p className="dye-entry-hint">{t('noEntryHelp')}</p>}
          <div className="editable-form">

            {['issued', 'wip'].map(key => (
              <div key={key} className="field">
                <label htmlFor={'dye-' + key}>{t(key)} {key === 'wip' && <i>*</i>}</label>
                <div className="quantity-stepper">
                  <button className="button button-square" type="button" aria-label={t('decrease') + ' · ' + t(key)}
                    disabled={dyeLocked || !(Number(dyeDraft?.[key]) > 0)} onClick={() => stepDyeQuantity(key, -1)}><Minus size={16} /></button>
                  <input id={'dye-' + key} type="number" min="0" step="any" value={dyeDraft?.[key] ?? 0}
                    disabled={dyeLocked} aria-required={key === 'wip'} onChange={event => changeRow(0, key, event.target.value)} />
                  <button className="button button-square" type="button" aria-label={t('increase') + ' · ' + t(key)}
                    disabled={dyeLocked} onClick={() => stepDyeQuantity(key, 1)}><Plus size={16} /></button>
                </div>
              </div>
            ))}
            {['unit', 'location', 'note'].map(key => (
              <label key={key} className="field">
                <span>{t(key)} {key === 'unit' && <i>*</i>}</span>
                <input type="text" value={dyeDraft?.[key] ?? ''} disabled={dyeLocked} onChange={event => changeRow(0, key, event.target.value)} />
              </label>
            ))}
          </div>
        </section>
      )}

      {isOther && (
        <>
          <section className="card other-type-card">
            <div className="scan-grid">
              <label className="field">
                <span>{t('materialType')} <i>*</i></span>
                <select value={materialType} disabled={busy} onChange={changeMaterial}>
                  <option value="">{t('select')}</option>
                  {materialTypes.map(type => <option key={type} value={type}>{t(type)}</option>)}
                </select>
              </label>
            </div>
            {materialType && (
              <form className="filter-grid" onSubmit={queryOther}>
                <label className="field">
                  <span>{t('month')}</span>
                  <input
                    value={month}
                    onChange={event => changeOtherFilter(setMonth, event.target.value)}
                    type="month"
                    disabled={busy}
                    required
                  />
                </label>
                <label className="field">
                  <span>{t('department')}</span>
                  <select
                    value={departmentFilter}
                    disabled={busy}
                    onChange={event => changeOtherFilter(setDepartmentFilter, event.target.value)}
                  >
                    <option value="">{t('all')}</option>
                    {otherDepartments.map(department => <option key={department} value={department}>{t(department)}</option>)}
                  </select>
                </label>
                <button className="button primary" type="submit" disabled={busy || rows.length > 0}>{t('find')}</button>
              </form>
            )}
          </section>

          {materialType ? (
            <section className="card">
              <div className="card-heading table-heading">
                <div className="heading-icon muted-icon"><ClipboardList size={20} /></div>
                <h2>{t('otherEntry')}</h2>
                <span className="count-label">{otherRows.length} {t('itemCount')}</span>
                <div className="ml-auto header-actions">
                  <OtherExcelExport
                    materialType={materialType}
                    month={month}
                    department={departmentFilter}
                    t={t}
                    format={format}
                    notify={notify}
                  />
                  {/* <button
                    className="button"
                    type="button"
                    disabled={busy || rows.length > 0 || !checked.length}
                    onClick={() => changeOtherRecords('confirm')}
                  >
                    <Check size={16} />{t('confirm')}
                  </button> */}
                  <button className="button" type="button" disabled={busy} onClick={addRow}><Plus size={16} />{t('new')}</button>
                  {deleteButton('button danger')}
                </div>
              </div>
              {error && <p className="field-error form-error" role="alert">{t(error)}</p>}
              <EntryTable rows={otherRows} columns={otherColumns} edits={rows.length ? (usesMaterialCatalog ? otherEditable : otherManualEditable) : []} checked={checked}
                selectable={otherRows.length > 0}
                canSelectRow={row => !busy && row.status === 'draft'} translate={t} format={format} onEdit={changeRow} onSelect={setChecked}
                renderCell={(row, key) => {
                  if (key === 'status' && row.status === 'draft') {
                    return (
                      <button
                        className="button danger-fill row-delete-button"
                        type="button"
                        disabled={busy}
                        onClick={() => removeRows([row.id])}
                      >
                        {t('removeRow')}
                      </button>
                    )
                  }

                  return usesMaterialCatalog && rows.length > 0 && ['materialCode', 'materialName'].includes(key) ? (
                    <MaterialCodePicker
                      row={row}
                      materialType={materialType}
                      field={key}
                      t={t}
                      onPick={item => selectMaterial(row.id, item)}
                    />
                  ) : null
                }} />
            </section>
          ) : (
            <section className="card"><EmptyState title={t('chooseMaterialHelp')} /></section>
          )}
        </>
      )}
    </>
  )
}
