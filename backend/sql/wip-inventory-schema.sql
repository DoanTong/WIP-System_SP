USE master;
GO
IF DB_ID(N'WIP_Inventory') IS NULL
    CREATE DATABASE WIP_Inventory;
GO

USE WIP_Inventory;
GO
IF OBJECT_ID(N'dbo.inventory_record', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.inventory_record (
        id uniqueidentifier NOT NULL CONSTRAINT PK_inventory_record PRIMARY KEY,
        record_key binary(32) NOT NULL CONSTRAINT UQ_inventory_record_key UNIQUE,
        kind varchar(10) NOT NULL CONSTRAINT CK_inventory_kind CHECK (kind IN ('yarn', 'greige', 'dye', 'other')),
        month varchar(7) NOT NULL,
        search_code nvarchar(max) NOT NULL,
        department nvarchar(64) NOT NULL,
        material_type nvarchar(64) NOT NULL,
        status varchar(10) NOT NULL CONSTRAINT DF_inventory_status DEFAULT 'draft'
            CONSTRAINT CK_inventory_status CHECK (status IN ('draft', 'confirmed')),
        version int NOT NULL CONSTRAINT DF_inventory_version DEFAULT 1,
        created_at datetime2(3) NOT NULL CONSTRAINT DF_inventory_created DEFAULT SYSUTCDATETIME(),
        operated_at datetime2(3) NOT NULL CONSTRAINT DF_inventory_operated DEFAULT SYSUTCDATETIME(),
        confirmed_at datetime2(3) NULL,
        details nvarchar(max) NOT NULL CONSTRAINT CK_inventory_details CHECK (ISJSON(details) = 1)
    );
    CREATE INDEX IX_inventory_lookup ON dbo.inventory_record (kind, month, status, created_at);
END;
GO
