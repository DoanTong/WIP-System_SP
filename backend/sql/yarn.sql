;WITH TargetCards AS (
    SELECT CardNo
    FROM MILL_KNCard
    WHERE BigCardNo = @InputCardNo
      AND IsManual = 1

    UNION

    SELECT @InputCardNo
    WHERE NOT EXISTS (
        SELECT 1
        FROM MILL_KNCard
        WHERE BigCardNo = @InputCardNo
          AND IsManual = 1
    )
)
SELECT
    b.CardNo AS 大卡号,
    c.YarnCode AS 纱线编码,
    c.YarnName AS 纱线名称,
    a.VendorYarnLot AS 供应商批号,
    a.BrandName AS 纱牌,
    b.BatchNo AS 本厂批号,
    (-b.TotalQty) AS 领纱数,
    d.InParentPercent AS 纱比,
    (-b.TotalQty) - (e.TotalNetWeight * (d.InParentPercent / 100)) AS 在制品纱数,
    e.TotalNetWeight AS 坯布入库重量,
    e.TotalNetQTY AS 坯布入库数量
FROM MILL_ScheduleOrderIssue AS a
INNER JOIN (
    SELECT CardNo, BatchNo, ReservationId, ItemSkuId, SUM(Qty) AS TotalQty
    FROM v_tracProdOrderIssue_K
    WHERE ReservationId IS NOT NULL
      AND CardNo IN (SELECT CardNo FROM TargetCards)
    GROUP BY CardNo, BatchNo, ReservationId, ItemSkuId
) AS b ON b.ReservationId = a.Id
LEFT JOIN MILL_MMMaterialYarn AS c ON b.ItemSkuId = c.MaterialId
INNER JOIN MILL_ScheduleOrderYarnRequire AS d ON a.MapId = d.Id
OUTER APPLY (
    SELECT SUM(a.NetWeight) AS TotalNetWeight, SUM(a.NetQTY) AS TotalNetQTY
    FROM MILL_KNFabricInfo AS a
    LEFT JOIN MILL_KNCutFabricHistory AS b ON a.FabricNo = b.FabricNo
    LEFT JOIN MILL_FabricOutNote AS c ON b.MIOutNoteNo = c.MIOutNoteNo
    WHERE a.CardNo IN (SELECT CardNo FROM TargetCards)
      AND c.Status = 10
) AS e
WHERE a.Type = 4

UNION ALL

SELECT
    b.CardNo AS 大卡号,
    c.YarnCode AS 纱线编码,
    c.YarnName AS 纱线名称,
    a.VendorYarnLot AS 供应商批号,
    a.BrandName AS 纱牌,
    b.BatchNo AS 本厂批号,
    (-b.TotalQty) AS 领纱数,
    d.InParentPercent AS 纱比,
    (-b.TotalQty) - (e.TotalNetWeight * (d.InParentPercent / 100)) AS 在制品纱数,
    e.TotalNetWeight AS 坯布入库重量,
    e.TotalNetQTY AS 坯布入库数量
FROM MILL_ScheduleOrderIssue AS a
INNER JOIN (
    SELECT CardNo, BatchNo, ReservationId, ItemSkuId, SUM(Qty) AS TotalQty
    FROM v_tracProdOrderIssue_K
    WHERE ReservationId IS NOT NULL
      AND CardNo IN (SELECT CardNo FROM TargetCards)
    GROUP BY CardNo, BatchNo, ReservationId, ItemSkuId
) AS b ON b.ReservationId = a.Id
LEFT JOIN MILL_MMMaterialYarn AS c ON b.ItemSkuId = c.MaterialId
INNER JOIN MILL_ScheduleOrderProdTask AS d ON a.MapId = d.Id
OUTER APPLY (
    SELECT SUM(a.NetWeight) AS TotalNetWeight, SUM(a.NetQTY) AS TotalNetQTY
    FROM MILL_KNFabricInfo AS a
    LEFT JOIN MILL_KNCutFabricHistory AS b ON a.FabricNo = b.FabricNo
    LEFT JOIN MILL_FabricOutNote AS c ON b.MIOutNoteNo = c.MIOutNoteNo
    WHERE a.CardNo IN (SELECT CardNo FROM TargetCards)
      AND c.Status = 10
) AS e
WHERE a.Type IN (3, 7);