export class InventoryError extends Error {
  constructor(key) {
    super(key)
    this.name = 'InventoryError'
    this.key = key
  }
}

async function requireApi() {
  throw new InventoryError('apiNotConfigured')
}

async function lookupWip(kind, code) {
  if (!['yarn', 'greige', 'dye'].includes(kind)) return requireApi()
  const params = new URLSearchParams({ code: String(code ?? '').trim() })
  let response
  let data

  try {
    response = await fetch(`/api/wip/${kind}/lookup?${params}`)
    data = await response.json()
  } catch {
    throw new InventoryError('yarnLookupFailed')
  }

  if (!response.ok) {
    throw new InventoryError(data?.error ?? 'yarnLookupFailed')
  }

  return data
}

const listeners = new Set()

async function inventoryRequest(url, options, errorKey) {
  let response
  let payload
  try {
    response = await fetch(url, options)
    payload = await response.json()
  } catch {
    throw new InventoryError(errorKey)
  }
  if (!response.ok) {
    const error = new InventoryError(payload?.error ?? errorKey)
    error.details = payload?.details
    throw error
  }
  return payload
}

async function changeInventory(action, rows) {
  const result = await inventoryRequest('/api/wip/records', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, rows }),
  }, 'storageUnavailable')
  for (const listener of listeners) listener()
  return result
}
async function readHistory(kind, filters = {}) {
  const params = new URLSearchParams()
  for (const key of ['month', 'code', 'status', 'department', 'materialType']) {
    if (filters[key]) params.set(key, filters[key])
  }

  const result = await inventoryRequest(
    `/api/wip/${encodeURIComponent(kind)}/history?${params}`,
    undefined,
    'storageReadError',
  )

  if (!Array.isArray(result?.rows)) throw new InventoryError('storageReadError')
  return result
}
export const inventoryRepository = {
  async list(kind, filters) {
    const { rows, warning } = await readHistory(kind, filters)
    if (warning) throw new InventoryError(warning)
    return rows
  },
  listOther: filters => readHistory('other', filters),

  lookup: lookupWip,
  async searchMaterials({ query, materialType, field }) {
    const params = new URLSearchParams({ query, materialType, field })
    const result = await inventoryRequest(
      `/api/wip/other/materials?${params}`,
      undefined,
      'materialLookupFailed',
    )
    if (!Array.isArray(result?.materials)) {
      throw new InventoryError('materialLookupFailed')
    }
    return result.materials
  },
  create: rows => changeInventory('create', rows),
  edit: rows => changeInventory('edit', rows),
  confirm: rows => changeInventory('confirm', rows),
  remove: rows => changeInventory('remove', rows),

  subscribe(listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}