import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeTranslator, materialTypes, otherDepartments, validMonth, validQuantity, departments } from '../src/domain.js'
import { InventoryError, inventoryRepository } from '../src/repository.js'
import { makeCsv } from '../src/report.js'

test('inventory reads and writes use the API and notify history subscribers', async context => {
  const calls = context.mock.method(globalThis, 'fetch', async (path, options) => {
    if (options?.method === 'POST') return new Response(JSON.stringify({ ok: true }))
    if (path.startsWith('/api/wip/other/materials?')) {
      return Response.json({
        materials: [{ materialCode: 'D-1', materialName: 'Dye' }],
      })
    }
    return new Response(JSON.stringify({ rows: [{ id: 'saved-greige' }] }))
  })
  const changes = context.mock.fn()
  const unsubscribe = inventoryRepository.subscribe(changes)
  assert.deepEqual(await inventoryRepository.list('greige', { month: '2026-12', code: 'BHS1' }),
    [{ id: 'saved-greige' }])
  assert.equal(calls.mock.calls[0].arguments[0], '/api/wip/greige/history?month=2026-12&code=BHS1')
  const entry = { kind: 'greige', ticket: 'F1', month: '2026-12', quantity: 44.8 }
  await inventoryRepository.create([entry])
  assert.equal(calls.mock.calls[1].arguments[0], '/api/wip/records')
  assert.deepEqual(JSON.parse(calls.mock.calls[1].arguments[1].body), { action: 'create', rows: [entry] })
  assert.equal(changes.mock.callCount(), 1)
  unsubscribe()
  await inventoryRepository.confirm([{ id: 'saved-greige', version: 1 }])
  assert.equal(changes.mock.callCount(), 1)
  assert.deepEqual(await inventoryRepository.searchMaterials({
    query: '',
    materialType: 'materialDye',
    field: 'materialCode',
  }), [{ materialCode: 'D-1', materialName: 'Dye' }])
})

test('material and department options retain their order and have labels in both languages', () => {
  assert.deepEqual(materialTypes, [
    'materialDye', 'materialProductionSupplies', 'materialEquipmentHardware', 'materialOldNeedles', 'materialNewNeedles',
  ])
  assert.deepEqual(otherDepartments, departments)
  assert.deepEqual(departments, [
    'otherDeptDyeing', 'otherDeptEditing', 'otherDeptInspection',
    'otherDeptQualityControl', 'otherDeptColor', 'otherDeptWarehouse',
    'dyeDeptPlanning', 'dyeDeptTechnical', 'dyeDeptLaboratory',
  ])
  for (const lang of ['vi', 'zh']) {
    const translate = makeTranslator(lang)
    for (const key of [...materialTypes, ...otherDepartments, 'apiNotConfigured']) {
      assert.notEqual(translate(key), key)
    }
  }
})

test('entry validation accepts zero and decimal quantities and rejects invalid months', () => {
  assert.equal(validMonth('2026-12'), true)
  assert.equal(validMonth('2026-13'), false)
  for (const value of ['0', '45.2', 891]) assert.equal(validQuantity(value), true)
  for (const value of ['', ' ', '-1', 'Infinity']) assert.equal(validQuantity(value), false)
})

test('CSV localizes labels and escapes user text', () => {
  const row = { materialCode: 'PKG-9000', materialName: 'Name, with "quote"', note: '=Sample', status: 'draft' }
  const output = makeCsv([row], ['materialCode', 'materialName', 'note', 'status'], makeTranslator('zh'))
  assert.match(output, /^\uFEFF"物料编码","物料名称","备注","状态"\r\n/)
  assert.match(output, /"Name, with ""quote""","'=Sample","待确认"/)
})
