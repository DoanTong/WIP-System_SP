import { readFile } from 'node:fs/promises'
import sql from 'mssql'

const [ordersSql, summarySql, yarnSql] = await Promise.all(
  ['orders.sql', 'summary.sql', 'yarn.sql'].map(name =>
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
export async function lookupYarn(code) {
  const pool = await getPool()
  const query = statement => pool.request()
    .input('InputCardNo', sql.VarChar(50), code)
    .query(statement)

  const [ordersResult, summaryResult, yarnResult] = await Promise.all([
    query(ordersSql),
    query(summarySql),
    query(yarnSql),
  ])
  const totals = summaryResult.recordset[0]
  const orders = ordersResult.recordset.map(row => ({
    productionOrder: row['生产单号'],
    clothCode: row['布编码'],
    clothName: row['布名称'],
    quantity: row['数量'],
  }))
  const items = yarnResult.recordset.map(row => ({
    cardNo: row['大卡号'],
    yarnCode: row['纱线编码'],
    yarnName: row['纱线名称'],
    supplierLot: row['供应商批号'],
    factoryLot: row['本厂批号'],
    brand: row['纱牌'],
    quantity: row['领纱数'],
    yarnRatio: row['纱比'],
    wip: row['在制品纱数'],
    location: '',
    note: '',
  }))

  if (!orders.length && !items.length && totals?.['总入库重量'] == null) {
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
    issued: totals?.['总发料数'] ?? null,
    received: totals?.['总入库重量'] ?? null,
    wip: totals?.['总在制品数'] ?? null,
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
        m.RawName AS clothName,
        f.NetWeight AS quantity
      FROM dbo.MILL_KNFabricInfo AS f
      LEFT JOIN dbo.MILL_KNCard AS c ON c.CardNo = f.CardNo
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
      SELECT DISTINCT CylinderNo, CardNo, RawNo, QuantityUnit
      FROM dbo.MILL_QCFabricWIP
      WHERE CylinderNo = @Vat;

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
    `)

  const [qcRows, dyeOrders, cylinderRows, issueRows] = result.recordsets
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
      workOrder: matchedCards.join(' / '),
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