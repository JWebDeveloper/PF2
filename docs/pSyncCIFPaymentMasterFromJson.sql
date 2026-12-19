/* ============================================================================
   Stored Procedure: [dbo].[pSyncCIFPaymentMasterFromJson]
   Date:             19-12-2026
   Purpose:          Driver-free alternative to OPENROWSET/ACE.OLEDB.
                     Accepts the payment gateway rows (exported from any Excel
                     sheet as JSON) via @GatewayJson and updates matching
                     records in [dbo].[CIFPaymentMaster] using SQL Server's
                     built-in OPENJSON (SQL Server 2016+).

   Matching Rules:
     - CIFPaymentMaster.BookingId = JSON.orderno
     - LTRIM(RTRIM(LOWER(CIFPaymentMaster.CandidateName)))
       = LTRIM(RTRIM(LOWER(JSON.name)))
     - Amount tie-breaker when numeric (for multi-instrument bookings)
     - Prioritizes multiple attempts: success > pending > failure, then latest
       transactionDate / entrydate.

   Example Usage:
     EXEC [dbo].[pSyncCIFPaymentMasterFromJson]
          @GatewayJson  = N'[{"orderno":"605195","name":"Simran Kaur","amount":"1300","transactionid":"605195_19122026121014","transactionDate":"2026-12-19 12:10:00","transactionstatus":"success","entrydate":"2026-12-19 12:10:19"}]',
          @OnlyNullOnly = 1,
          @UpdatedBy    = N'ExcelSyncSP';
   ============================================================================ */

CREATE OR ALTER PROCEDURE [dbo].[pSyncCIFPaymentMasterFromJson]
    @GatewayJson  NVARCHAR(MAX),
    @OnlyNullOnly BIT           = 1,          -- 1 = update only PaymentStatus IS NULL; 0 = update all mismatches
    @UpdatedBy    NVARCHAR(100) = N'ExcelSyncSP'
AS
BEGIN
    SET NOCOUNT ON;

    IF @GatewayJson IS NULL OR ISJSON(@GatewayJson) <> 1
    BEGIN
        RAISERROR('Parameter @GatewayJson must be a valid JSON array.', 16, 1);
        RETURN;
    END

    ;WITH ParsedGateway AS (
        SELECT
            LTRIM(RTRIM(j.orderno)) AS OrderNoStr,
            LTRIM(RTRIM(LOWER(j.name))) AS CleanName,
            TRY_CAST(j.amount AS DECIMAL(18, 2)) AS AmountVal,
            LTRIM(RTRIM(j.transactionid)) AS TransactionNo,
            LOWER(LTRIM(RTRIM(j.transactionstatus))) AS CleanStatus,
            COALESCE(
                TRY_CAST(j.transactionDate AS DATETIME),
                TRY_CAST(j.entrydate AS DATETIME)
            ) AS EffectivePaymentDate,
            COALESCE(
                TRY_CAST(j.entrydate AS DATETIME),
                TRY_CAST(j.transactionDate AS DATETIME)
            ) AS SortDate
        FROM OPENJSON(@GatewayJson)
        WITH (
            orderno           NVARCHAR(100) '$.orderno',
            name              NVARCHAR(200) '$.name',
            amount            NVARCHAR(100) '$.amount',
            transactionid     NVARCHAR(150) '$.transactionid',
            transactionDate   NVARCHAR(100) '$.transactionDate',
            transactionstatus NVARCHAR(100) '$.transactionstatus',
            entrydate         NVARCHAR(100) '$.entrydate'
        ) j
        WHERE j.orderno IS NOT NULL
          AND j.transactionstatus IS NOT NULL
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
END;
GO

