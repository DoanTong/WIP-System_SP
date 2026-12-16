import { Pencil } from 'lucide-react'
import { numberFields, wideFields } from '../domain.js'
import EmptyState from './EmptyState.jsx'

const codeFields = ['workOrder', 'productionOrder', 'yarnCode', 'clothCode', 'ticket', 'factoryLot', 'supplierLot']

export default function EntryTable({
  rows,
  columns,
  edits = [],
  checked = [],
  selectable,
  canSelectRow = () => true,
  translate,
  format,
  onEdit,
  onSelect,
  renderCell,
}) {
  const selectableRows = selectable ? rows.filter(canSelectRow) : []
  const allChecked = selectableRows.length > 0 && selectableRows.every(row => checked.includes(row.id))
  const partiallyChecked = !allChecked && selectableRows.some(row => checked.includes(row.id))

  function selectRow(id, enabled) {
    onSelect(enabled ? [...checked, id] : checked.filter(item => item !== id))
  }

  return (
    <>
      <div className="table-scroll">
        <table className="data-table entry-table">
          <thead>
            <tr>
              {selectable && (
                <th className="check-cell">
                  <input
                    type="checkbox"
                    aria-label={translate('selectPage')}
                    disabled={!selectableRows.length}
                    checked={allChecked}
                    ref={input => { if (input) input.indeterminate = partiallyChecked }}
                    onChange={event => onSelect(event.target.checked ? selectableRows.map(row => row.id) : [])}
                  />
                </th>
              )}
              <th scope="col" className="index-cell">#</th>
              {columns.map(key => (
                <th key={key} scope="col" className={columnClass(key)}>
                  <span className="column-title">
                    {edits.includes(key) && <Pencil size={13} className="edit-icon" />}{translate(key)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          {rows.length > 0 && (
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.id ?? index} className={checked.includes(row.id) ? 'selected-row' : undefined}>
                  {selectable && (
                    <td className="check-cell">
                      <input
                        type="checkbox"
                        aria-label={translate('row') + ' ' + (index + 1)}
                        checked={checked.includes(row.id)}
                        disabled={!canSelectRow(row)}
                        onChange={event => selectRow(row.id, event.target.checked)}
                      />
                    </td>
                  )}
                  <td className="index-cell">{index + 1}</td>
                  {columns.map(key => {
                    const numeric = numberFields.has(key)
                    return (
                      <td key={key} className={columnClass(key)}>
                        {renderCell?.(row, key) ?? (edits.includes(key) ? (
                          <input className={numeric ? 'cell-input quantity-input' : 'cell-input'}
                            aria-label={translate(key) + ' · ' + (index + 1)} type={numeric ? 'number' : 'text'}
                            min={numeric ? 0 : undefined} step={numeric ? 'any' : undefined} value={row[key] ?? ''}
                            onChange={event => onEdit(index, key, event.target.value)} />
                        ) : (
                          <span className={codeFields.includes(key) ? 'code-text' : undefined}>{format(row[key], key)}</span>
                        ))}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          )}
        </table>
      </div>
      {!rows.length && <EmptyState title={translate('noRows')} description={translate('noEntryHelp')} />}
    </>
  )
}

export function columnClass(key) {
  return [
    numberFields.has(key) && 'numeric',
    wideFields.has(key) && 'wide-cell',
    key === 'materialCode' && 'material-code-cell',
    key === 'materialName' && 'material-name-cell',
  ].filter(Boolean).join(' ') || undefined
}