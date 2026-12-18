import { createServer } from 'node:http'
import {
  checkDatabase, lookupYarn, searchYarnCards,
  lookupGreige, searchGreigeTickets,
  lookupDye, searchDyeVats, searchDyeMaterials,
} from './database.mjs'
import { changeInventory, InventoryRequestError, listInventory } from './inventory.mjs'

function json(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  response.end(JSON.stringify(payload))
}

async function readJson(request) {
  if (!/^application\/json\b/i.test(request.headers['content-type'] ?? '')) {
    throw new InventoryRequestError('requiredFields', 415)
  }
  const chunks = []
  let length = 0
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    length += chunk.length
    if (length > 1024 * 1024) break
    chunks.push(chunk)
  }
  if (length > 1024 * 1024) {
    request.resume()
    throw new InventoryRequestError('requiredFields', 413)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new InventoryRequestError('requiredFields')
  }
}

async function handleRequest(request, response) {
  const url = new URL(request.url, 'http://127.0.0.1')
  const history = /^\/api\/wip\/(yarn|greige|dye|other)\/history$/.exec(url.pathname)
  const isMutation = url.pathname === '/api/wip/records'
  if (history || isMutation) {
    const method = history ? 'GET' : 'POST'
    if (request.method !== method) {
      response.setHeader('Allow', method)
      return json(response, 405, { error: 'methodNotAllowed' })
    }
    try {
      if (history) {
        const filters = Object.fromEntries(url.searchParams)
        const result = await listInventory(history[1], filters)
        return json(response, 200, result)
      }
      const payload = await readJson(request)
      await changeInventory(payload?.action, payload?.rows, request.user)
      return json(response, 200, { ok: true })
    } catch (error) {
      if (error instanceof InventoryRequestError) return json(response, error.status, {
        error: error.message,
        details: error.details,
      })
      console.error('WIP inventory:', error.code ?? error.name)
      return json(response, 503, { error: history ? 'storageReadError' : 'storageUnavailable' })
    }
  }

  const isHealth = url.pathname === '/api/health/db'
  const isGreige = url.pathname.startsWith('/api/wip/greige/')
  const isDye = url.pathname.startsWith('/api/wip/dye/')
  const isLookup = /^\/api\/wip\/(yarn|greige|dye)\/lookup$/.test(url.pathname)
  const isSuggestions = /^\/api\/wip\/(yarn|greige|dye)\/suggestions$/.test(url.pathname)
  const isMaterials = url.pathname === '/api/wip/other/materials'
  if (!isHealth && !isLookup && !isSuggestions && !isMaterials) {
    return json(response, 404, { error: 'notFound' })
  }
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return json(response, 405, { error: 'methodNotAllowed' })
  }

  const code = url.searchParams.get('code')?.trim() ?? ''
  if (isLookup && !code) return json(response, 400, { error: 'emptyCode' })
  if (isLookup && (code.length > 50 || /[\x00-\x1f\x7f]/.test(code))) {
    return json(response, 400, { error: 'invalidYarnCode' })
  }

  try {
    if (isHealth) return json(response, 200, { ok: true, ...await checkDatabase() })
    if (isMaterials) {
      const materialType = url.searchParams.get('materialType')
      const field = url.searchParams.get('field')
      const term = url.searchParams.get('query')?.trim() ?? ''

      if (materialType !== 'materialDye' ||
        !['materialCode', 'materialName'].includes(field) ||
        term.length > 100 || /[\x00-\x1f\x7f]/.test(term)) {
        return json(response, 400, { error: 'requiredFields' })
      }

      return json(response, 200, { materials: await searchDyeMaterials(term, field) })
    }
    if (isSuggestions) {
      const term = url.searchParams.get('query')?.trim() ?? ''

      if (term.length > 50 || /[\x00-\x1f\x7f]/.test(term)) {
        return json(response, 400, { error: 'invalidYarnCode' })
      }

      const search = isDye ? searchDyeVats : isGreige ? searchGreigeTickets : searchYarnCards
      const codes = await search(term)
      return json(response, 200, { codes })
    }
    const lookup = isDye ? lookupDye : isGreige ? lookupGreige : lookupYarn
    const data = await lookup(code)
    if (!data) return json(response, 404, { error: 'notFound' })
    return json(response, 200, data)
  } catch (error) {
    console.error('SQL Server:', error.code ?? error.name, error.number ?? '', error.message)
    if (isMaterials) {
      const notConfigured = ['DYE_CATALOG_NOT_CONFIGURED', 'DB_NOT_CONFIGURED'].includes(error.code)
      return json(response, 503, {
        error: notConfigured ? 'materialCatalogNotConfigured' : 'materialLookupFailed',
      })
    }
    const key = error.code === 'DB_NOT_CONFIGURED' ? 'apiNotConfigured' : 'yarnLookupFailed'
    return json(response, 503, { error: key })
  }
}

const server = createServer((request, response) => {
  handleRequest(request, response).catch(error => {
    console.error('HTTP:', error.code ?? error.name)
    if (response.headersSent) response.destroy()
    else json(response, 500, { error: 'yarnLookupFailed' })
  })
})

server.listen(3001, '127.0.0.1', () => {
  console.log('WIP API đang chạy tại http://127.0.0.1:3001')
})
