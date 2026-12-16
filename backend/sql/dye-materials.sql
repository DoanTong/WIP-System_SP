SELECT
    CONVERT(varchar(20), Id) AS materialId,
    TRIM(ChemicCode) AS materialCode,
    TRIM(ChemicName) AS materialName,
    TRIM(sMaterialGroup) AS materialCategory,
    CAST('' AS nvarchar(100)) AS spec,
    COALESCE(
        NULLIF(NULLIF(TRIM(InventoryUnit), ''), '%'),
        NULLIF(NULLIF(TRIM(Unit), ''), '%')
    ) AS unit
FROM dbo.MILL_PdFnChemic
WHERE Enabled = 1;