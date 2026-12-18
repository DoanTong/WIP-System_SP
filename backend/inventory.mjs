import { createHash, randomUUID } from 'node:crypto'
import sql from 'mssql'
import {
  KINDS, departments, editableHistory, greigeColumns, historyColumns,
  historyField, materialTypes, normalize, numberFields, otherDepartments,
  otherColumns, recordKey, validMonth, validQuantity, yarnColumns,
} from '../src/domain.js'
import { lookupDye } from './database.mjs'
const extraFields = {
  yarn: yarnColumns,
  greige: greigeColumns,
  dye: [],
  other: [...otherColumns, 'department', 'materialType'],
}
const requiredFields = {
  yarn: ['workOrder', 'yarnCode', 'unit'],
  greige: ['ticket', 'workOrder', 'unit'],
  dye: ['vat', 'department', 'unit'],
  other: ['materialType', 'materialCode', 'materialName', 'unit'],
}
const text = value => typeof value === 'string' ? value.trim() : ''
const isObject = value => value != null && typeof value === 'object' && !Array.isArray(value)

export class InventoryRequestError extends Error {
  constructor(key, status = 400) {
    super(key)
    this.status = status
  }
}

function fieldValue(kind, key, value, required = false) {
  if (!numberFields.has(key)) return text(value)
  if (!required && (value == null || value === '')) return null
  const signed = kind === 'yarn' && (key === 'wip' || key === 'quantity')
  const valid = signed
    ? (typeof value === 'number' || text(value) !== '') && Number.isFinite(Number(value))
    : validQuantity(value)
  if (!valid) throw new InventoryRequestError('invalidQuantity')
  return Number(value)
}

function validateEntry(entry, username) {
  if (!isObject(entry) || !KINDS.includes(entry.kind)) throw new InventoryRequestError('requiredFields')
  const { kind, month } = entry
  if (typeof month !== 'string' || !validMonth(month)) throw new InventoryRequestError('invalidMonth')
  const requiredNumbers = kind === 'dye' ? ['issued', 'wip'] : [kind === 'yarn' ? 'wip' : 'quantity']
  const fields = new Set([...historyColumns[kind], ...extraFields[kind]])
  for (const key of ['status', 'createdBy', 'createdAt', 'operatedBy', 'operatedAt', 'confirmedBy', 'confirmedAt', 'month', 'operatedDate']) fields.delete(key)
  const record = { kind, month }
  for (const key of fields) record[key] = fieldValue(kind, key, entry[key], requiredNumbers.includes(key))

  if (requiredFields[kind].some(key => !record[key])) throw new InventoryRequestError('requiredFields')
  if ((kind === 'dye' && !departments.includes(record.department)) ||
    (kind === 'other' && (!materialTypes.includes(record.materialType) ||
      (record.department && !otherDepartments.includes(record.department))))) {
    throw new InventoryRequestError('requiredFields')
  }
  if (kind === 'other') record.createdBy = username
  return record
}

let pendingInventoryPool

async function getInventoryPool() {
  const connectionString = process.env.WIP_CONNECTION_STRING?.trim()
  if (!connectionString) throw new InventoryRequestError('apiNotConfigured', 503)

  if (!pendingInventoryPool) {
    const pool = new sql.ConnectionPool(connectionString)
    pool.on('error', error => console.error('WIP SQL pool:', error.code ?? error.name))
    pendingInventoryPool = pool.connect().catch(error => {
      pendingInventoryPool = undefined
      throw error
    })
  }
  return pendingInventoryPool
}

export async function listInventory(kind, filters) {
  const { month = '', code = '', status = '', department = '', materialType = '' } = filters

  if (!KINDS.includes(kind) || (status && !['draft', 'confirmed'].includes(status))) {
    throw new InventoryRequestError('requiredFields')
  }
  if (month && !validMonth(month)) throw new InventoryRequestError('invalidMonth')

  const pool = await getInventoryPool()
  const result = await pool.request()
    .input('kind', sql.VarChar(10), kind)
    .input('month', sql.VarChar(7), month)
    .input('code', sql.NVarChar(sql.MAX), normalize(code))
    .input('status', sql.VarChar(10), status)
    .input('department', sql.NVarChar(sql.MAX), department)
    .input('materialType', sql.NVarChar(sql.MAX), materialType)
    .query(`
      SELECT id, details, status, version, created_at, operated_at, confirmed_at
      FROM dbo.inventory_record
      WHERE kind = @kind
        AND (@month = '' OR month = @month)
        AND (@code = N'' OR CHARINDEX(@code, search_code) > 0)
        AND (@status = '' OR status = @status)
        AND (@department = N'' OR department = @department)
        AND (@materialType = N'' OR material_type = @materialType)
      ORDER BY created_at DESC, id DESC;
    `)

  const rows = result.recordset.map(row => {
    const details = JSON.parse(row.details)
    const operatedAt = kind === 'other' && row.version === 1 && !details.operatedBy
      ? null
      : row.operated_at

    return {
      ...details,
      id: row.id,
      status: row.status,
      version: row.version,
      createdAt: row.created_at,
      operatedAt,
      confirmedAt: row.confirmed_at,
      ...(kind === 'other' ? { operatedDate: operatedAt } : {}),
    }
  })

  if (kind !== 'dye') return { rows }

  const vats = [...new Set(rows
    .filter(row => !text(row.workOrder))
    .map(row => normalize(row.vat))
    .filter(Boolean))]
  const workOrders = new Map()

  for (let index = 0; index < vats.length; index += 5) {
    const batch = vats.slice(index, index + 5)
    const results = await Promise.allSettled(batch.map(vat => lookupDye(vat)))

    for (const [offset, result] of results.entries()) {
      if (result.status === 'fulfilled') {
        const workOrder = text(result.value?.details?.workOrder)
        if (workOrder) workOrders.set(batch[offset], workOrder)
      }
    }
  }

  return {
    rows: rows.map(row => {
      const workOrder = workOrders.get(normalize(row.vat))
      return !text(row.workOrder) && workOrder ? { ...row, workOrder } : row
    }),
  }
}

async function insertInventory(transaction, record) {
  const key = createHash('sha256').update(recordKey(record)).digest()
  await transaction.request()
    .input('id', sql.UniqueIdentifier, randomUUID())
    .input('recordKey', sql.Binary(32), key)
    .input('kind', sql.VarChar(10), record.kind)
    .input('month', sql.VarChar(7), record.month)
    .input('code', sql.NVarChar(sql.MAX), normalize(record[historyField[record.kind]]))
    .input('department', sql.NVarChar(64), record.department ?? '')
    .input('materialType', sql.NVarChar(64), record.materialType ?? '')
    .input('details', sql.NVarChar(sql.MAX), JSON.stringify(record))
    .query(`
      INSERT INTO dbo.inventory_record
        (id, record_key, kind, month, search_code, department, material_type, details)
      VALUES (@id, @recordKey, @kind, @month, @code, @department, @materialType, @details);
    `)
}

function forDraft(transaction, entry) {
  return transaction.request()
    .input('id', sql.UniqueIdentifier, entry.id)
    .input('version', sql.Int, entry.version)
}
async function updateDraft(transaction, action, entry, username) {
  const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
  if (!isObject(entry) || !uuid.test(text(entry.id)) || !Number.isInteger(entry.version) ||
    entry.version < 1 || entry.version >= 2147483647) {
    throw new InventoryRequestError('requiredFields')
  }

  const guard = "WHERE id = @id AND status = 'draft' AND version = @version"
  let result
  if (action === 'remove') {
    result = await forDraft(transaction, entry).query(`DELETE FROM dbo.inventory_record ${guard};`)
  } else if (action === 'confirm') {
    result = await forDraft(transaction, entry)
      .input('operator', sql.NVarChar(sql.MAX), username)
      .query(`
        UPDATE dbo.inventory_record
        SET status = 'confirmed',
            confirmed_at = SYSUTCDATETIME(),
            operated_at = SYSUTCDATETIME(),
            version = version + 1,
            details = CASE WHEN kind = 'other'
              THEN JSON_MODIFY(details, '$.operatedBy', @operator)
              ELSE details
            END
        ${guard};
      `)
  } else {
    if (!isObject(entry.changes)) throw new InventoryRequestError('requiredFields')
    const selected = await forDraft(transaction, entry).query(`
      SELECT kind, details FROM dbo.inventory_record ${guard};
    `)
    const row = selected.recordset[0]
    if (!row) throw new InventoryRequestError('recordChanged', 409)
    const record = JSON.parse(row.details)
    if (row.kind === 'other') record.operatedBy = username
    for (const [key, value] of Object.entries(entry.changes)) {
      if (!editableHistory[row.kind].includes(key)) throw new InventoryRequestError('requiredFields')
      record[key] = fieldValue(row.kind, key, value, true)
      if (['materialName', 'unit'].includes(key) && !record[key]) {
        throw new InventoryRequestError('requiredFields')
      }
    }
    result = await forDraft(transaction, entry)
      .input('details', sql.NVarChar(sql.MAX), JSON.stringify(record))
      .query(`
        UPDATE dbo.inventory_record
        SET details = @details, operated_at = SYSUTCDATETIME(), version = version + 1
        ${guard};
      `)
  }
  if (result.rowsAffected[0] !== 1) throw new InventoryRequestError('recordChanged', 409)
}

export async function changeInventory(action, rows, account) {
  if (!['create', 'edit', 'confirm', 'remove'].includes(action)) {
    throw new InventoryRequestError('requiredFields')
  }
  if (!Array.isArray(rows) || !rows.length) {
    throw new InventoryRequestError('missingRows')
  }

  const username = text(account?.username)
  const entries = action === 'create'
    ? rows.map(entry => validateEntry(entry, username))
    : rows

  const pool = await getInventoryPool()
  const transaction = pool.transaction()
  let rowIndex = 0
  await transaction.begin()

  try {
    for (const [index, entry] of entries.entries()) {
      rowIndex = index
      if (action === 'create') {
        await insertInventory(transaction, entry)
      } else {
        await updateDraft(transaction, action, entry, username)
      }
    }
    await transaction.commit()
  } catch (error) {
    await transaction.rollback().catch(() => { })
    if (action !== 'create' || ![2601, 2627].includes(error.number)) {
      throw error
    }

    const duplicate = new InventoryRequestError('duplicateRecord', 409)
    const entry = entries[rowIndex]
    if (entry.kind !== 'other') throw duplicate

    const key = recordKey(entry)
    const previousIndex = entries.findIndex((row, index) =>
      index < rowIndex && recordKey(row) === key
    )

    const existing = previousIndex >= 0 ? null : await pool.request()
      .input('recordKey', sql.Binary(32), createHash('sha256').update(key).digest())
      .query('SELECT department, status FROM dbo.inventory_record WHERE record_key = @recordKey;')
      .then(result => result.recordset[0] ?? null)
      .catch(() => null)

    duplicate.details = {
      row: rowIndex + 1,
      materialCode: entry.materialCode,
      materialType: entry.materialType,
      month: entry.month,
      location: entry.location,
      previousRow: previousIndex >= 0 ? previousIndex + 1 : null,
      existing,
    }
    throw duplicate
  }
}
