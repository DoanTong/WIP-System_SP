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
),
BigCardWeight AS (
    SELECT CASE
        WHEN COUNT(DISTINCT RequireWeight) = 1
         AND COUNT(RequireWeight) = COUNT(*)
        THEN MAX(RequireWeight)
    END AS RequireWeight
    FROM MILL_KNBigCard
    WHERE BigCardNo = @InputCardNo
)
SELECT
    b.OrderNos AS 生产单号,
    e.RawCode AS 布编码,
    e.RawName AS 布名称,
    CASE
        WHEN a.IsManual = 1 AND a.BigCardNo = @InputCardNo
        THEN d.RequireWeight
        ELSE a.RequireWeight
    END AS 卡任务量
FROM MILL_KNCard AS a
INNER JOIN MILL_ScheduleOrderProdTask AS b ON a.ScheduleTaskId = b.Id
INNER JOIN MILL_MMMaterialRaw AS e ON a.MaterialId = e.MaterialId
CROSS JOIN BigCardWeight AS d
WHERE a.CardNo IN (SELECT CardNo FROM TargetCards);