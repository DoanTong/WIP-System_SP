import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeTranslator, materialTypes, otherDepartments, validMonth, validQuantity } from '../src/domain.js'
import { InventoryError, inventoryRepository } from '../src/repository.js'
import { makeCsv } from '../src/report.js'

test('lookups and writes report missing API configuration while history opens empty', async () => {
  assert.deepEqual(await inventoryRepository.list('other', { month: '2026-12' }), [])
  const operations = [
    () => inventoryRepository.lookup('yarn', 'QA-ORDER'),
    () => inventoryRepository.create([]),
    () => inventoryRepository.edit([]),
    () => inventoryRepository.confirm([]),
    () => inventoryRepository.remove([]),
  ]
  for (const operation of operations) {
    await assert.rejects(operation, error => error instanceof InventoryError && error.key === 'apiNotConfigured')
  }
  assert.doesNotThrow(inventoryRepository.subscribe(() => {}))
})

test('material and department options retain their order and have labels in both languages', () => {
  assert.deepEqual(materialTypes, [
    'materialDye', 'materialProductionSupplies', 'materialEquipmentHardware', 'materialOldNeedles', 'materialNewNeedles',
  ])
  assert.deepEqual(otherDepartments, [
    'otherDeptWeaving', 'otherDeptDyeing', 'otherDeptEditing', 'otherDeptInspection',
    'otherDeptQualityControl', 'otherDeptColor', 'otherDeptWarehouse',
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
