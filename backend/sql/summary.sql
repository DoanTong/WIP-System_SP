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
    @InputCardNo AS InputCardNo,
    SUM(a.NetWeight) AS 总入库重量,
    ISNULL(MAX(o.总发料数), 0) AS 总发料数,
    (ISNULL(MAX(o.总发料数), 0) - SUM(a.NetWeight)) AS 总在制品数
FROM MILL_KNFabricInfo AS a
LEFT JOIN MILL_KNCutFabricHistory AS b ON a.FabricNo = b.FabricNo
LEFT JOIN MILL_FabricOutNote AS c ON b.MIOutNoteNo = c.MIOutNoteNo
OUTER APPLY (
    SELECT SUM(-Qty) AS 总发料数
    FROM v_tracProdOrderIssue_K
    WHERE CardNo = a.CardNo
) AS o
WHERE a.CardNo IN (SELECT CardNo FROM TargetCards)
  AND c.Status = 10;
