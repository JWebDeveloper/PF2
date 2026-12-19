/* ============================================================================
   Stored Procedure: [dbo].[pSyncCIFPaymentMasterFromExcel]
   Date:             19-12-2026
   Purpose:          Dynamically read the payment gateway worksheet (any sheet
                     name via @SheetName, defaulting to Sheet1$) from an
                     Excel (.xlsx) file and update matching records in
                     [dbo].[CIFPaymentMaster].

   Matching Rules:
     - CIFPaymentMaster.BookingId = Excel.orderno
     - LTRIM(RTRIM(LOWER(CIFPaymentMaster.CandidateName)))
       = LTRIM(RTRIM(LOWER(Excel.name)))
     - Amount tie-breaker when numeric (for multi-instrument bookings)
     - Prioritizes multiple attempts: success > pending > failure, then latest
       transactionDate / entrydate.

   Prerequisites on SQL Server (run once by DBA if not already enabled):
     EXEC sp_configure 'show advanced options', 1; RECONFIGURE;
     EXEC sp_configure 'Ad Hoc Distributed Queries', 1; RECONFIGURE;
     -- Requires Microsoft Access Database Engine (ACE.OLEDB.12.0 or 16.0)
     -- installed on the SQL Server machine, and SQL Server service account
     -- read permission on @ExcelFilePath.

   Example Usage:
     -- Default (reads Sheet1$):
     EXEC [dbo].[pSyncCIFPaymentMasterFromExcel]
          @ExcelFilePath = N'D:\Projects\CIF-New\docs\CIF-Excel-Sheet.xlsx';

     -- Or specify any worksheet name (with or without trailing $):
     EXEC [dbo].[pSyncCIFPaymentMasterFromExcel]
          @ExcelFilePath = N'D:\Projects\CIF-New\docs\CIF-Excel-Sheet.xlsx',
          @SheetName     = N'Sheet2$',
          @OnlyNullOnly  = 1,
          @UpdatedBy     = N'SystemSync';
   ============================================================================ */

CREATE OR ALTER PROCEDURE [dbo].[pSyncCIFPaymentMasterFromExcel]
    @ExcelFilePath NVARCHAR(500),
    @SheetName     NVARCHAR(128) = N'Sheet1$',
    @OnlyNullOnly  BIT           = 1,          -- 1 = update only PaymentStatus IS NULL; 0 = update all mismatches
    @UpdatedBy     NVARCHAR(100) = N'ExcelSyncSP'
AS
BEGIN
    SET NOCOUNT ON;

    IF @ExcelFilePath IS NULL OR LTRIM(RTRIM(@ExcelFilePath)) = N''
    BEGIN
        RAISERROR('Parameter @ExcelFilePath is required.', 16, 1);
        RETURN;
    END

    IF @SheetName IS NULL OR LTRIM(RTRIM(@SheetName)) = N''
        SET @SheetName = N'Sheet1$';

    -- Ensure sheet name ends with $
    IF RIGHT(@SheetName, 1) <> N'$'
        SET @SheetName = @SheetName + N'$';

    IF OBJECT_ID('tempdb..#ExcelGatewayData') IS NOT NULL
        DROP TABLE #ExcelGatewayData;

    CREATE TABLE #ExcelGatewayData (
        orderno           NVARCHAR(100) NULL,
        name              NVARCHAR(200) NULL,
        amount            NVARCHAR(100) NULL,
        transactionid     NVARCHAR(150) NULL,
        paidamount        NVARCHAR(100) NULL,
        transactionDate   NVARCHAR(100) NULL,
        transactionstatus NVARCHAR(100) NULL,
        entrydate         NVARCHAR(100) NULL,
        responseurl       NVARCHAR(500) NULL
    );

    DECLARE @Sql NVARCHAR(MAX);
    DECLARE @SafePath NVARCHAR(500) = REPLACE(@ExcelFilePath, N'''', N'''''');
    DECLARE @SafeSheet NVARCHAR(128) = REPLACE(@SheetName, N']', N']]');

    -- Try ACE.OLEDB.12.0 (change to 16.0 if SQL Server has Access Database Engine 2016 installed)
    SET @Sql = N'
        INSERT INTO #ExcelGatewayData
        (
            orderno, name, amount, transactionid, paidamount,
            transactionDate, transactionstatus, entrydate, responseurl
        )
        SELECT
            CAST(orderno AS NVARCHAR(100)),
            CAST(name AS NVARCHAR(200)),
            CAST(amount AS NVARCHAR(100)),
            CAST(transactionid AS NVARCHAR(150)),
            CAST(paidamount AS NVARCHAR(100)),
            CAST(transactionDate AS NVARCHAR(100)),
            CAST(transactionstatus AS NVARCHAR(100)),
            CAST(entrydate AS NVARCHAR(100)),
            CAST(responseurl AS NVARCHAR(500))
        FROM OPENROWSET(
            ''Microsoft.ACE.OLEDB.12.0'',
            ''Excel 12.0 Xml;HDR=YES;IMEX=1;Database=' + @SafePath + ''',
            ''SELECT * FROM [' + @SafeSheet + ']''
        );';

    EXEC sp_executesql @Sql;

    ;WITH RankedGateway AS (
        SELECT
            LTRIM(RTRIM(g.orderno)) AS OrderNoStr,
            LTRIM(RTRIM(LOWER(g.name))) AS CleanName,
            TRY_CAST(g.amount AS DECIMAL(18, 2)) AS AmountVal,
            LTRIM(RTRIM(g.transactionid)) AS TransactionNo,
            LOWER(LTRIM(RTRIM(g.transactionstatus))) AS CleanStatus,
            COALESCE(
                TRY_CAST(g.transactionDate AS DATETIME),
                TRY_CAST(g.entrydate AS DATETIME)
            ) AS EffectivePaymentDate,
            ROW_NUMBER() OVER (
                PARTITION BY
                    LTRIM(RTRIM(g.orderno)),
                    LTRIM(RTRIM(LOWER(g.name))),
                    TRY_CAST(g.amount AS DECIMAL(18, 2))
                ORDER BY
                    CASE LOWER(LTRIM(RTRIM(g.transactionstatus)))
                        WHEN 'success' THEN 1
                        WHEN 'pending' THEN 2
                        WHEN 'failure' THEN 3
                        ELSE 4
                    END ASC,
                    COALESCE(TRY_CAST(g.entrydate AS DATETIME), TRY_CAST(g.transactionDate AS DATETIME)) DESC,
                    g.transactionid DESC
            ) AS rn
        FROM #ExcelGatewayData g
        WHERE g.orderno IS NOT NULL
          AND g.transactionstatus IS NOT NULL
    )
    UPDATE pm
    SET
        pm.PaymentStatus = rg.CleanStatus,
        pm.PaymentDate   = COALESCE(pm.PaymentDate, rg.EffectivePaymentDate),
        pm.TransactionNo = rg.TransactionNo,
        pm.UpdatedBy     = @UpdatedBy,
        pm.UpdatedOn     = GETDATE()
    FROM [dbo].[CIFPaymentMaster] pm
    INNER JOIN RankedGateway rg
        ON rg.rn = 1
       AND CAST(pm.BookingId AS VARCHAR(50)) = rg.OrderNoStr
       AND LTRIM(RTRIM(LOWER(pm.CandidateName))) = rg.CleanName
       AND (
           TRY_CAST(pm.Amount AS DECIMAL(18, 2)) = rg.AmountVal
           OR rg.AmountVal IS NULL
       )
    WHERE (
              @OnlyNullOnly = 1
              AND pm.PaymentStatus IS NULL
          )
       OR (
              @OnlyNullOnly = 0
              AND (
                  pm.PaymentStatus IS NULL
                  OR LOWER(LTRIM(RTRIM(pm.PaymentStatus))) <> rg.CleanStatus
                  OR ISNULL(pm.TransactionNo, '') <> ISNULL(rg.TransactionNo, '')
              )
          );

    SELECT @@ROWCOUNT AS UpdatedRows;

    DROP TABLE #ExcelGatewayData;
END;
GO

