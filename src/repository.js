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

export const inventoryRepository = {
  async list() {
    return []
  },

  lookup: lookupWip,
  searchMaterials: requireApi,
  create: requireApi,
  edit: requireApi,
  confirm: requireApi,
  remove: requireApi,

  subscribe() {
    return () => { }
  },
}