;WITH TargetCards AS (
    -- 情况1：输入是大卡号（IsManual = 1），展开为该大卡下的所有小卡号
    SELECT CardNo
    FROM MILL_KNCard
    WHERE BigCardNo = @InputCardNo
      AND IsManual = 1

    UNION

    -- 情况2：输入不是大卡号，按小卡号本身查询
    SELECT @InputCardNo
    WHERE NOT EXISTS (
        SELECT 1
        FROM MILL_KNCard
        WHERE BigCardNo = @InputCardNo
          AND IsManual = 1
    )
)

SELECT
    b.OrderNos AS 生产单号,
    e.RawCode AS 布编码,
    e.RawName AS 布名称,
    CASE a.IsManual WHEN 1 THEN COALESCE(d.RequireQty, a.RequireQty) ELSE a.RequireQty END AS 数量
FROM MILL_KNCard AS a
INNER JOIN MILL_ScheduleOrderProdTask AS b ON a.ScheduleTaskId = b.Id
OUTER APPLY (
    SELECT RequireQty
    FROM MILL_KNBigCard
    WHERE BigCardNo = @InputCardNo
) AS d
INNER JOIN MILL_MMMaterialRaw AS e ON a.MaterialId = e.MaterialId
WHERE a.CardNo IN (SELECT CardNo FROM TargetCards);
