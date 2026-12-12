import { useId, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import {
    departments,
    historyColumns,
    localMonth,
    numberFields,
    otherColumns,
    otherDepartments,
    validMonth,
} from '../domain.js'
import { InventoryError, inventoryRepository } from '../repository.js'

const otherReportColumns = [
    'status',
    ...otherColumns,
    'materialType',
    'department',
    'month',
    'createdBy',
    'createdAt',
    'operatedBy',
    'operatedAt',
]

const departmentsByKind = {
    dye: departments,
    other: otherDepartments,
}

async function downloadExcel(records, columns, kind, month, t, format) {
    const { default: ExcelJS } = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet(t(`${kind}Nav`), {
        views: [{ state: 'frozen', ySplit: 1 }],
    })

    sheet.columns = columns.map(key => ({
        header: t(key),
        width: ['materialName', 'spec', 'note'].includes(key) ? 32 : 20,
    }))
    sheet.getRow(1).font = { bold: true }

    for (const record of records) {
        sheet.addRow(columns.map(key => {
            const value = record[key]
            if (value == null || value === '') return ''
            if (numberFields.has(key) && Number.isFinite(Number(value))) {
                return Number(value)
            }
            return String(format(value, key))
        }))
    }

    const buffer = await workbook.xlsx.writeBuffer()
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `spower-wip-${kind}-${month}.xlsx`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function OtherExcelExport({
    kind = 'other',
    materialType,
    month = '',
    department = '',
    t,
    format,
    notify,
}) {
    const columns = kind === 'other' ? otherReportColumns : historyColumns[kind]
    const departmentOptions = departmentsByKind[kind] ?? []
    const titleId = useId()
    const dialog = useRef(null)
    const [exportMonth, setExportMonth] = useState(month)
    const [exportDepartment, setExportDepartment] = useState(department)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    function openDialog() {
        setExportMonth(month || localMonth())
        setExportDepartment(department)
        setError('')
        dialog.current.showModal()
    }

    async function exportReport(event) {
        event.preventDefault()
        if (busy) return

        if (!validMonth(exportMonth)) {
            setError('invalidMonth')
            return
        }

        setBusy(true)
        setError('')

        try {
            const filters = { month: exportMonth }
            if (kind === 'other') filters.materialType = materialType
            if (departmentOptions.length > 0) filters.department = exportDepartment

            const records = await inventoryRepository.list(kind, filters)

            if (records.length === 0) {
                setError('exportExcelEmpty')
                return
            }

            await downloadExcel(records, columns, kind, exportMonth, t, format)
            dialog.current.close()
            notify('exportExcelDone')
        } catch (cause) {
            setError(cause instanceof InventoryError ? cause.key : 'exportExcelFailed')
        } finally {
            setBusy(false)
        }
    }

    return (
        <>
            <button className="button" type="button" onClick={openDialog}>
                <Download size={16} />
                {t('exportExcel')}
            </button>

            <dialog
                ref={dialog}
                className="confirm-dialog"
                aria-labelledby={titleId}
                onCancel={event => {
                    if (busy) event.preventDefault()
                }}
            >
                <h2 id={titleId}>{t('exportExcel')}</h2>

                <form
                    onSubmit={exportReport}
                    style={{ display: 'grid', gap: 12, marginTop: 16 }}
                >
                    <label className="field">
                        <span>{t('month')}</span>
                        <input
                            type="month"
                            value={exportMonth}
                            onChange={event => setExportMonth(event.target.value)}
                            disabled={busy}
                            required
                        />
                    </label>

                    {departmentOptions.length > 0 && (
                        <label className="field">
                            <span>{t('department')}</span>
                            <select
                                value={exportDepartment}
                                onChange={event => setExportDepartment(event.target.value)}
                                disabled={busy}
                            >
                                <option value="">{t('all')}</option>
                                {departmentOptions.map(key => (
                                    <option key={key} value={key}>{t(key)}</option>
                                ))}
                            </select>
                        </label>
                    )}

                    {error && (
                        <div className="field-error" role="alert">{t(error)}</div>
                    )}

                    <div className="dialog-actions">
                        <button
                            className="button"
                            type="button"
                            disabled={busy}
                            onClick={() => dialog.current.close()}
                        >
                            {t('cancel')}
                        </button>
                        <button className="button primary" type="submit" disabled={busy}>
                            {t(busy ? 'exportExcelBusy' : 'confirm')}
                        </button>
                    </div>
                </form>
            </dialog>
        </>
    )
}