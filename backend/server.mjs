import { createServer } from 'node:http'
import {
  checkDatabase, lookupYarn, searchYarnCards,
  lookupGreige, searchGreigeTickets,
  lookupDye, searchDyeVats,
} from './database.mjs'

function json(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  response.end(JSON.stringify(payload))
}

async function handleRequest(request, response) {
  const url = new URL(request.url, 'http://127.0.0.1')
  const isHealth = url.pathname === '/api/health/db'
  const isGreige = url.pathname.startsWith('/api/wip/greige/')
  const isDye = url.pathname.startsWith('/api/wip/dye/')
  const isLookup = /^\/api\/wip\/(yarn|greige|dye)\/lookup$/.test(url.pathname)
  const isSuggestions = /^\/api\/wip\/(yarn|greige|dye)\/suggestions$/.test(url.pathname)
  const isYarnHistory = url.pathname === '/api/wip/yarn/history'
  // const isLookup = /^\/api\/wip\/(yarn|greige)\/lookup$/.test(url.pathname)
  // const isSuggestions = /^\/api\/wip\/(yarn|greige)\/suggestions$/.test(url.pathname)

  if (!isHealth && !isLookup && !isSuggestions && !isYarnHistory) {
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
    if (isYarnHistory) {
      const filters = {
        month: url.searchParams.get('month') ?? '',
        code: url.searchParams.get('code') ?? '',
        status: url.searchParams.get('status') ?? '',
      }

      return json(response, 200, {
        rows: await listLegacyYarnHistory(filters),
      })
    }
    if (isHealth) return json(response, 200, { ok: true, ...await checkDatabase() })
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
