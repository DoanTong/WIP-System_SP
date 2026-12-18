import { readFile } from 'node:fs/promises'
import sql from 'mssql'
import { makeTranslator, normalize, otherDepartments } from '../src/domain.js'

const [ordersSql, yarnSql] = await Promise.all(
  ['orders.sql', 'yarn.sql'].map(name =>
    readFile(new URL(`./sql/${name}`, import.meta.url), 'utf8')),
)
let pendingPool

function getPool() {
  const connectionString = process.env.DB_CONNECTION_STRING?.trim()
  if (!connectionString) {
    throw Object.assign(new Error('Missing DB_CONNECTION_STRING'), {
      code: 'DB_NOT_CONFIGURED',
    })
  }
  if (!pendingPool) {
    const pool = new sql.ConnectionPool(connectionString)
    pool.on('error', error => console.error('SQL Server pool:', error.code ?? error.name))
    pendingPool = pool.connect().catch(error => {
      pendingPool = undefined
      throw error
    })
  }
  return pendingPool
}

export async function checkDatabase() {
  const pool = await getPool()
  const result = await pool.request().query(`
    SELECT DB_NAME() AS databaseName;
    SELECT TOP (0) CardNo FROM MILL_KNCard;
    SELECT TOP (0) CardNo FROM v_tracProdOrderIssue_K;
  `)
  return result.recordset[0]
}
export async function listErpDyeMaterialHistory({ month, code = '' }) {
  const pool = await getPool()
  const { recordset } = await pool.request()
    .input('Month', sql.VarChar(7), month)
    .input('Code', sql.NVarChar(sql.MAX), code)
    .query(`
      DECLARE @FromDate date = CONVERT(date, @Month + '-01', 23);

      SELECT
        CONVERT(varchar(20), Id) AS materialId,
        TRIM(ChemicCode) AS materialCode,
        TRIM(ChemicName) AS materialName,
        TRIM(sMaterialGroup) AS materialCategory,
        COALESCE(NULLIF(TRIM(InventoryUnit), ''), TRIM(Unit)) AS unit,
        TRIM(Department) AS department
      FROM dbo.MILL_PdFnChemic
      WHERE Enabled = 1
        AND TimeLastMod >= @FromDate
        AND TimeLastMod < DATEADD(month, 1, @FromDate)
        AND NULLIF(TRIM(ChemicCode), '') IS NOT NULL
        AND (@Code = N'' OR CHARINDEX(@Code, UPPER(ChemicCode)) > 0)
      ORDER BY ChemicCode, Id;
    `)

  return recordset.map(({ materialId, ...material }) => ({
    ...material,
    id: 'erp:' + materialId,
    kind: 'other',
    source: 'erp',
    materialType: 'materialDye',
    month,
    quantity: null,
    status: 'notCounted',
  }))
}
export async function searchDyeMaterials(term, field) {
  const source = await readFile(
    new URL('./sql/dye-materials.sql', import.meta.url),
    'utf8',
  ).catch(error => {
    if (error.code !== 'ENOENT') throw error
    return ''
  })

  const catalog = source.trim().replace(/;\s*$/, '')
  if (!catalog) {
    throw Object.assign(new Error('Missing ERP dye materials query'), {
      code: 'DYE_CATALOG_NOT_CONFIGURED',
    })
  }

  const pool = await getPool()
  const result = await pool.request()
    .input('Term', sql.NVarChar(100), term)
    .input('Field', sql.VarChar(20), field)
    .query(`
      SELECT DISTINCT 
    materialId, materialCode, materialName, materialCategory, spec, unit
      FROM (${catalog}) AS DyeCatalog
      WHERE (@Term = N'' OR CHARINDEX(
    @Term,
    CASE WHEN @Field = 'materialName' THEN materialName ELSE materialCode END
) > 0)
        AND NULLIF(LTRIM(RTRIM(materialCode)), '') IS NOT NULL
      ORDER BY materialCode, materialName, materialId;
    `)

  const text = value => String(value ?? '').trim()
  return result.recordset.map(row => ({
    materialId: row.materialId,
    materialCode: text(row.materialCode),
    materialName: text(row.materialName),
    materialCategory: text(row.materialCategory),
    spec: text(row.spec),
    unit: text(row.unit),
  }))
}
export async function searchYarnCards(term) {
  const pool = await getPool()
  if (term === '') {
    const result = await pool.request().query(`
      SELECT DISTINCT CardNo AS code
      FROM dbo.MILL_KNCard
      WHERE CardNo IS NOT NULL AND CardNo <> ''
      ORDER BY CardNo
    `)

    return result.recordset.map(row => row.code.trim())
  }

  const result = await pool.request()
    .input('Term', sql.VarChar(50), term)
    .query(`
      WITH MatchingCodes AS (
        SELECT CardNo AS code
        FROM MILL_KNCard
        WHERE CHARINDEX(@Term, CardNo) > 0

        UNION

        SELECT BigCardNo AS code
        FROM MILL_KNCard
        WHERE IsManual = 1
          AND CHARINDEX(@Term, BigCardNo) > 0
      )
      SELECT TOP (10) code
      FROM MatchingCodes
      ORDER BY CASE
        WHEN code = @Term THEN 0
        WHEN CHARINDEX(@Term, code) = 1 THEN 1
        ELSE 2
      END, code;
    `)

  return result.recordset.map(row => row.code.trim())
}

const yarnCardWeightsSql = `
  ;WITH TargetCards AS (
    SELECT CardNo
    FROM dbo.MILL_KNCard
    WHERE BigCardNo = @InputCardNo AND IsManual = 1

    UNION

    SELECT @InputCardNo
    WHERE NOT EXISTS (
      SELECT 1
      FROM dbo.MILL_KNCard
      WHERE BigCardNo = @InputCardNo AND IsManual = 1
    )
  ),
  CardRates AS (
    SELECT
      target.CardNo,
      CASE WHEN COUNT(DISTINCT t.Id) = 1
              AND COUNT(DISTINCT b.RequireWeight) = 1
              AND COUNT(b.RequireWeight) = COUNT(*)
              AND COUNT(t.LossWeight) = COUNT(*)
              AND MIN(b.RequireWeight) > 0
              AND MIN(t.LossWeight) >= 0
        THEN CAST(
          ROUND(100.0 * MAX(t.LossWeight) / NULLIF(MAX(b.RequireWeight), 0), 2)
          AS decimal(18, 2)
        )
      END AS LossPercent
    FROM TargetCards AS target
    LEFT JOIN dbo.MILL_KNCard AS c ON c.CardNo = target.CardNo
    LEFT JOIN dbo.MILL_KNBigCard AS b
      ON b.BigCardNo = COALESCE(NULLIF(c.BigCardNo, ''), c.CardNo)
    LEFT JOIN dbo.MILL_ScheduleOrderProdTask AS t ON t.Id = c.ScheduleTaskId
    GROUP BY target.CardNo
  )
  SELECT
    r.CardNo AS cardNo,
    receipts.FabricWeight AS fabricReceived,
    CASE
      WHEN receipts.FabricWeight = 0 THEN 0
      ELSE receipts.FabricWeight * (1 + r.LossPercent / 100.0)
    END AS yarnReceived,
    issues.IssuedWeight AS issued
  FROM CardRates AS r
  OUTER APPLY (
    SELECT SUM(f.NetWeight) AS FabricWeight
    FROM dbo.MILL_KNFabricInfo AS f
    WHERE f.CardNo = r.CardNo
      AND EXISTS (
        SELECT 1
        FROM dbo.MILL_KNCutFabricHistory AS h
        JOIN dbo.MILL_FabricOutNote AS n ON n.MIOutNoteNo = h.MIOutNoteNo
        WHERE h.FabricNo = f.FabricNo AND n.Status = 10
      )
  ) AS receipts
  OUTER APPLY (
    SELECT SUM(-i.Qty) AS IssuedWeight
    FROM dbo.v_tracProdOrderIssue_K AS i
    WHERE i.CardNo = r.CardNo
  ) AS issues;
`

function roundKg(weight) {
  const cents = Math.round((Math.abs(weight) + Number.EPSILON) * 100)
  return Math.sign(weight) * cents / 100
}

function getWipByYarnLine(rows, cardWeights) {
  const weightsByCard = new Map(cardWeights.map(card => [card.cardNo.trim(), card]))
  const linesByCard = new Map()
  const wip = new Array(rows.length).fill(null)

  for (const [index, row] of rows.entries()) {
    const cardNo = row['大卡号']?.trim()
    if (!linesByCard.has(cardNo)) linesByCard.set(cardNo, [])
    linesByCard.get(cardNo).push({ index, row })
  }

  for (const [cardNo, lines] of linesByCard) {
    const card = weightsByCard.get(cardNo)
    if (!card || (card.fabricReceived != null && card.yarnReceived == null)) continue

    const yarnCodes = lines.map(({ row }) => row['纱线编码']?.trim())
    const ratios = lines.map(({ row }) => row['纱比'])

    // A yarn split across several lots needs a lot-level allocation from the ERP.
    if (yarnCodes.some(code => !code) || new Set(yarnCodes).size !== lines.length) continue
    if (ratios.some(ratio => ratio == null || ratio < 0)) continue
    if (Math.abs(ratios.reduce((total, ratio) => total + ratio, 0) - 100) > 0.02) continue

    for (const { index, row } of lines) {
      const oldWip = row['在制品纱数']
      const oldFabricReceived = row['坯布入库重量']
      if (oldWip == null || oldFabricReceived == null) continue

      const adjustment = (oldFabricReceived - (card.yarnReceived ?? 0)) * row['纱比'] / 100
      wip[index] = roundKg(oldWip + adjustment)
    }
  }

  return wip
}

export async function lookupYarn(code) {
  const pool = await getPool()
  const query = statement => pool.request()
    .input('InputCardNo', sql.VarChar(50), code)
    .query(statement)

  const [ordersResult, cardWeightsResult, yarnResult] = await Promise.all([
    query(ordersSql),
    query(yarnCardWeightsSql),
    query(yarnSql),
  ])

  const cardWeights = cardWeightsResult.recordset
  const receivedCards = cardWeights.filter(card => card.fabricReceived != null)

  const fabricReceived = receivedCards.length
    ? receivedCards.reduce((total, card) => total + card.fabricReceived, 0)
    : null

  const received = receivedCards.length && receivedCards.every(card => card.yarnReceived != null)
    ? roundKg(receivedCards.reduce((total, card) => total + card.yarnReceived, 0))
    : null

  const issued = fabricReceived != null || cardWeights.some(card => card.issued != null)
    ? roundKg(cardWeights.reduce((total, card) => total + (card.issued ?? 0), 0))
    : null

  const orders = ordersResult.recordset.map(row => ({
    productionOrder: row['生产单号'],
    clothCode: row['布编码'],
    clothName: row['布名称'],
    quantity: row['卡任务量'],
  }))

  const lineWip = getWipByYarnLine(yarnResult.recordset, cardWeights)
  const items = yarnResult.recordset.map((row, index) => ({
    cardNo: row['大卡号'],
    yarnCode: row['纱线编码'],
    yarnName: row['纱线名称'],
    supplierLot: row['供应商批号'],
    factoryLot: row['本厂批号'],
    brand: row['纱牌'],
    quantity: row['领纱数'],
    yarnRatio: row['纱比'],
    wip: lineWip[index],
    location: '',
    note: '',
  }))

  if (!orders.length && !items.length && fabricReceived == null && issued == null) {
    const found = await query(`
      SELECT TOP (1) CardNo
      FROM MILL_KNCard
      WHERE CardNo = @InputCardNo OR (BigCardNo = @InputCardNo AND IsManual = 1)
    `)
    if (!found.recordset.length) return null
  }

  const firstOrder = orders[0]
  const sameCloth = firstOrder && orders.every(order =>
    order.clothCode === firstOrder.clothCode && order.clothName === firstOrder.clothName)

  return {
    code,
    details: {
      workOrder: code,
      clothCode: sameCloth ? firstOrder.clothCode : null,
      clothName: sameCloth ? firstOrder.clothName : null,
    },
    orders,
    items,
    issued,
    fabricReceived,
    received,
    wip: received != null && issued != null ? roundKg(issued - received) : null,
  }
}

export async function searchGreigeTickets(term) {
  const pool = await getPool()
  const result = await pool.request()
    .input('Term', sql.VarChar(50), term)
    .query(`
      SELECT DISTINCT FabricNo AS ticket
      FROM dbo.MILL_KNFabricInfo
      WHERE FabricNo IS NOT NULL
        AND FabricNo <> ''
        AND (@Term = '' OR CHARINDEX(@Term, FabricNo) > 0)
      ORDER BY ticket
    `)

  return result.recordset.map(row => row.ticket.trim())
}

export async function lookupGreige(ticket) {
  const pool = await getPool()
  const result = await pool.request()
    .input('Ticket', sql.VarChar(50), ticket)
    .query(`
      SELECT TOP (1)
        f.FabricNo AS ticket,
        f.CardNo AS workOrder,
        p.OrderNos AS productionOrder,
        m.RawCode AS clothCode,
        m.RawName AS clothName,
        f.NetWeight AS quantity
      FROM dbo.MILL_KNFabricInfo AS f
      LEFT JOIN dbo.MILL_KNCard AS c ON c.CardNo = f.CardNo
      LEFT JOIN dbo.MILL_ScheduleOrderProdTask AS p ON p.Id = c.ScheduleTaskId
      LEFT JOIN dbo.MILL_MMMaterialRaw AS m ON m.MaterialId = c.MaterialId
      WHERE f.FabricNo = @Ticket
    `)

  const row = result.recordset[0]
  if (!row) return null

  const code = row.ticket.trim()
  return {
    code,
    details: { ...row, ticket: code, unit: 'KGS', location: '', note: '' },
  }
}

export async function searchDyeVats(term) {
  const pool = await getPool()
  const result = await pool.request()
    .input('Term', sql.VarChar(50), term)
    .query(`
      SELECT DISTINCT CylinderNo AS code
      FROM dbo.MILL_QCFabricWIP
      WHERE CylinderNo IS NOT NULL
        AND CylinderNo <> ''
        AND (@Term = '' OR CHARINDEX(@Term, CylinderNo) > 0)
      ORDER BY code
    `)

  return result.recordset.map(row => row.code.trim())
}

export async function lookupDye(vat) {
  const pool = await getPool()
  const result = await pool.request()
    .input('Vat', sql.VarChar(50), vat)
    .query(`
      SELECT DISTINCT
    q.CylinderNo, q.CardNo, q.RawNo, q.QuantityUnit,
    fabric.CardNo AS FabricCardNo,
    card.CardNo AS DirectCardNo
FROM dbo.MILL_QCFabricWIP AS q
LEFT JOIN dbo.MILL_KNCard AS card
    ON card.CardNo = NULLIF(TRIM(q.CardNo), '')
OUTER APPLY (
    SELECT TOP (1) WITH TIES f.CardNo
    FROM dbo.MILL_KNFabricInfo AS f
    WHERE f.FabricNo IN (
        NULLIF(TRIM(q.FabricNo), ''),
        NULLIF(TRIM(q.ParentFabricNo), ''),
        NULLIF(TRIM(q.RootFabricNo), '')
    )
      AND NULLIF(TRIM(f.CardNo), '') IS NOT NULL
    ORDER BY CASE
        WHEN f.FabricNo = TRIM(q.FabricNo) THEN 1
        WHEN f.FabricNo = TRIM(q.ParentFabricNo) THEN 2
        ELSE 3
    END
) AS fabric
WHERE q.CylinderNo = @Vat;

      SELECT OrderNo, ColorCode
      FROM dbo.view_ReceivedWIP
      WHERE CylinderNo = @Vat

      UNION

      SELECT OrderNo, ColorCode
      FROM dbo.view_NotReceivedWIP
      WHERE CylinderNo = @Vat;

      SELECT DISTINCT ColorCode, JobNos, Ordercolor AS CustomerColor
      FROM dbo.MILL_PDCylinderMain
      WHERE CylinderNo = @Vat;

      ;WITH FabricWeights AS (
        SELECT DISTINCT FabricNo, NetWeight
        FROM dbo.view_NotReceivedWIP
        WHERE CylinderNo = @Vat
      ),
      Preparation AS (
        SELECT SUM(NetWeight) AS TotalWeight
        FROM FabricWeights
        HAVING COUNT(*) > 0
           AND COUNT(*) = COUNT(DISTINCT NULLIF(TRIM(FabricNo), ''))
           AND COUNT(*) = COUNT(NetWeight)
           AND MIN(NetWeight) >= 0
      ),
      Movement AS (
        SELECT
          MIN(CylinderInputQuantity) AS InputQuantity,
          MIN(UPPER(TRIM(CylinderInputQuantityUnit))) AS InputUnit
        FROM dbo.MILL_WipOnTheWay
        WHERE CylinderNo = @Vat OR CylinderBusinessNo = @Vat
        HAVING COUNT(DISTINCT CylinderInputQuantity) = 1
           AND COUNT(DISTINCT NULLIF(UPPER(TRIM(CylinderInputQuantityUnit)), '')) = 1
      )
      SELECT CAST(ROUND(p.TotalWeight, 2) AS decimal(18, 2)) AS issued,
             m.InputUnit AS unit
      FROM Preparation AS p
      CROSS JOIN Movement AS m
      WHERE m.InputUnit = 'KG'
        AND p.TotalWeight > 0
        AND ROUND(p.TotalWeight, 2) = ABS(ROUND(m.InputQuantity, 2));
        SELECT DISTINCT TRIM(i.CardNo) AS IssuedCardNo
FROM dbo.MILL_PDFabricPreparation AS p
JOIN dbo.MILL_PDFabricPreparationIssue AS i ON i.HeaderId = p.Id
WHERE p.CylinderNo = @Vat
  AND p.Status = 10
  AND NULLIF(TRIM(i.CardNo), '') IS NOT NULL
ORDER BY IssuedCardNo;
    `)

  const [qcRows, dyeOrders, cylinderRows, issueRows, fabricIssueRows] = result.recordsets
  if (!qcRows.length) return null

  const unique = (rows, key) => [...new Set(
    rows.map(row => String(row[key] ?? '').trim()).filter(Boolean),
  )]

  const factoryColors = unique(cylinderRows, 'ColorCode')
  const dyeJobs = unique(cylinderRows, 'JobNos')
  const customerColors = unique(cylinderRows, 'CustomerColor')
  const issue = issueRows[0]
  const code = qcRows[0].CylinderNo.trim()
  const cards = unique(qcRows, 'CardNo')
  const units = unique(qcRows, 'QuantityUnit')
  const orders = []
  const matchedCards = []

  for (const card of cards) {
    const orderResult = await pool.request()
      .input('InputCardNo', sql.VarChar(50), card)
      .query(ordersSql)

    if (orderResult.recordset.length) {
      matchedCards.push(card)
      orders.push(...orderResult.recordset)
    }
  }
  const workOrders = [...new Set(qcRows.map(row => {
    const qcCard = String(row.CardNo ?? '').trim()
    return String(row.FabricCardNo ?? '').trim()
      || String(row.DirectCardNo ?? '').trim()
      || (matchedCards.includes(qcCard) ? qcCard : '')
  }).filter(Boolean))]
  const issuedCards = unique(fabricIssueRows, 'IssuedCardNo')
  const qcClothCodes = unique(qcRows, 'RawNo')
  const clothCodes = qcClothCodes.length
    ? qcClothCodes
    : unique(orders, '布编码')
  const colorCodes = unique(dyeOrders, 'ColorCode')

  let clothName = ''
  let color = ''
  let composition = ''

  if (clothCodes.length === 1) {
    const catalog = await pool.request()
      .input('RawCode', sql.NVarChar(100), clothCodes[0])
      .input('ColorCode', sql.NVarChar(100), colorCodes.length === 1 ? colorCodes[0] : null)
      .query(`
        SELECT DISTINCT RawName
        FROM dbo.MILL_MMMaterialRaw
        WHERE RawCode = @RawCode;

        SELECT DISTINCT ColorName, FabricComposition
        FROM dbo.MILL_MMMaterial
        WHERE RawCode = @RawCode AND ColorCode = @ColorCode;
      `)

    const [fabrics, colors] = catalog.recordsets
    const names = unique(fabrics, 'RawName')
    const colorNames = unique(colors, 'ColorName')
    const compositions = unique(colors, 'FabricComposition')
    if (compositions.length === 1) composition = compositions[0]
    if (names.length === 1) clothName = names[0]
    if (colorNames.length === 1) color = colorNames[0]
  }

  return {
    code,
    details: {
      vat: code,
      workOrder: (issuedCards.length ? issuedCards : workOrders).join(' / '),
      qcCardNo: cards.join(' / '),
      productionOrder: unique(dyeOrders, 'OrderNo').join(' / ')
        || unique(orders, '生产单号').join(' / '),
      clothCode: clothCodes.join(' / '),
      clothName,
      composition,
      erpColorCode: colorCodes.join(' / '),
      factoryColor: factoryColors.length === 1 ? factoryColors[0] : '',
      color,
      issued: issue?.issued ?? null,
      unit: issue?.unit ?? (units.length === 1 ? units[0] : ''),
      dyeOrder: dyeJobs.length === 1 ? dyeJobs[0] : '',
      customerColor: customerColors.length === 1 ? customerColors[0] : '',
    },
  }
}