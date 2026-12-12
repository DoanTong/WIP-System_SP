import { labelFields } from './domain.js'

function cell(value) {
  if (value == null) return '""'
  let safe = String(value)
  if (typeof value === 'string' && /^[\s\uFEFF]*(?:[=+\-@]|[\t\r\n])/.test(value)) {
    safe = "'" + safe
  }
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function makeCsv(rows, columns, translate) {
  const lines = [columns.map(key => cell(translate(key))).join(',')]
  for (const row of rows) {
    lines.push(columns.map(key => cell(labelFields.has(key) ? translate(row[key]) : row[key])).join(','))
  }
  return '\uFEFF' + lines.join('\r\n')
}

export function downloadReport(rows, columns, translate, kind) {
  const blob = new Blob([makeCsv(rows, columns, translate)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'spower-wip-' + kind + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
