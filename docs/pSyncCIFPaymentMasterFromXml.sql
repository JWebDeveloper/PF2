/* ============================================================================
   Stored Procedure: [dbo].[pSyncCIFPaymentMasterFromXml]
   Date:             19-12-2026
   Compatibility:    SQL Server 2008 / 2012 / 2014 / 2016+ (no OLE DB driver,
                     no OPENJSON/ISJSON required).
   Purpose:          Accepts payment gateway rows as XML (@GatewayXml) from
                     any Excel sheet and updates matching records in
                     [dbo].[CIFPaymentMaster].

   Matching Rules:
     - CIFPaymentMaster.BookingId = XML.orderno
     - LTRIM(RTRIM(LOWER(CIFPaymentMaster.CandidateName)))
       = LTRIM(RTRIM(LOWER(XML.name)))
     - Amount tie-breaker when numeric (for multi-instrument bookings)
     - Prioritizes multiple attempts: success > pending > failure, then latest
       transactionDate / entrydate.

   Example Usage:
     EXEC [dbo].[pSyncCIFPaymentMasterFromXml]
          @GatewayXml = N'<rows>
              <row orderno="605195" name="Simran Kaur" amount="1300"
                   transactionid="605195_19122026121014"
                   transactionDate="2026-12-19 12:10:00"
                   transactionstatus="success"
                   entrydate="2026-12-19 12:10:19" />
          </rows>',
          @OnlyNullOnly = 1,
          @UpdatedBy    = N'ExcelSyncSP';
   ============================================================================ */

IF OBJECT_ID('dbo.pSyncCIFPaymentMasterFromXml', 'P') IS NOT NULL
    DROP PROCEDURE [dbo].[pSyncCIFPaymentMasterFromXml];
GO

CREATE PROCEDURE [dbo].[pSyncCIFPaymentMasterFromXml]
    @GatewayXml   XML,
    @OnlyNullOnly BIT           = 1,          -- 1 = update only PaymentStatus IS NULL; 0 = update all mismatches
    @UpdatedBy    NVARCHAR(100) = N'ExcelSyncSP'
AS
BEGIN
    SET NOCOUNT ON;

    IF @GatewayXml IS NULL
    BEGIN
        RAISERROR('Parameter @GatewayXml is required.', 16, 1);
        RETURN;
    END

    ;WITH ParsedGateway AS (
        SELECT
            LTRIM(RTRIM(x.r.value('@orderno', 'VARCHAR(50)'))) AS OrderNoStr,
            LTRIM(RTRIM(LOWER(x.r.value('@name', 'NVARCHAR(200)')))) AS CleanName,
            CASE
                WHEN ISNUMERIC(x.r.value('@amount', 'VARCHAR(50)')) = 1
                THEN CAST(x.r.value('@amount', 'VARCHAR(50)') AS DECIMAL(18, 2))
                ELSE NULL
            END AS AmountVal,
            LTRIM(RTRIM(x.r.value('@transactionid', 'VARCHAR(100)'))) AS TransactionNo,
            LOWER(LTRIM(RTRIM(x.r.value('@transactionstatus', 'VARCHAR(50)')))) AS CleanStatus,
            COALESCE(
                CASE WHEN ISDATE(x.r.value('@transactionDate', 'VARCHAR(50)')) = 1
                     THEN CAST(x.r.value('@transactionDate', 'VARCHAR(50)') AS DATETIME) END,
                CASE WHEN ISDATE(x.r.value('@entrydate', 'VARCHAR(50)')) = 1
                     THEN CAST(x.r.value('@entrydate', 'VARCHAR(50)') AS DATETIME) END
            ) AS EffectivePaymentDate,
            COALESCE(
                CASE WHEN ISDATE(x.r.value('@entrydate', 'VARCHAR(50)')) = 1
                     THEN CAST(x.r.value('@entrydate', 'VARCHAR(50)') AS DATETIME) END,
                CASE WHEN ISDATE(x.r.value('@transactionDate', 'VARCHAR(50)')) = 1
                     THEN CAST(x.r.value('@transactionDate', 'VARCHAR(50)') AS DATETIME) END
            ) AS SortDate
        FROM @GatewayXml.nodes('/rows/row') AS x(r)
        WHERE x.r.value('@orderno', 'VARCHAR(50)') IS NOT NULL
          AND x.r.value('@transactionstatus', 'VARCHAR(50)') IS NOT NULL
    ),
    RankedGateway AS (
        SELECT
            OrderNoStr,
            CleanName,
            AmountVal,
            TransactionNo,
            CleanStatus,
            EffectivePaymentDate,
            ROW_NUMBER() OVER (
                PARTITION BY
                    OrderNoStr,
                    CleanName,
                    AmountVal
                ORDER BY
                    CASE CleanStatus
                        WHEN 'success' THEN 1
                        WHEN 'pending' THEN 2
                        WHEN 'failure' THEN 3
                        ELSE 4
                    END ASC,
                    SortDate DESC,
                    TransactionNo DESC
            ) AS rn
        FROM ParsedGateway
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
           (ISNUMERIC(pm.Amount) = 1 AND CAST(pm.Amount AS DECIMAL(18, 2)) = rg.AmountVal)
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
END;
GO

