# Offline Payment Portal — Implementation Tasklist

**Date:** 18-Dec-2026  
**Scope:** Frontend (`CIF-New` Angular), Backend (`CIF-Web-Api-dot-net-9` .NET 9 Web API), and Database (`SQL Server`)

---

## 1. Frontend Tasks (`d:\Projects\CIF-New`)

1. **Create Offline Payment Models**
   - File: `src/app/views/pages/AdminDashboard/OfflinePaymentPortal/offline-payment.model.ts`
   - Defined `OfflinePaymentModel`, `InstrumentOption`, and `BookingRecord` interfaces.

2. **Add Frontend API Service Method**
   - File: `src/app/_services/lpu-cifweb.service.ts`
   - Added `OfflinePaymentCrudOperation(data: FormData, action: 'Insert' | 'Update' | 'Delete' | 'View')` posting `FormData` to `api/LpuCIF/OfflinePaymentCrudOperation`.

3. **Create Offline Payment Portal Component & Validation Logic**
   - File: `src/app/views/pages/AdminDashboard/OfflinePaymentPortal/offline-payment-portal.component.ts`
   - Copied `EventsCrud` functionality: auth cookie validation (`authData`), loading overlay, reactive form, Base64 file reading (max 5MB), SweetAlert2 alerts, CRUD handlers (`Insert`, `Update`, `Delete`, `View`), `onViewFile`, search, and pagination.
   - Loaded CIF Booking records (`GetAllBookingTests()`) and CIF Instruments (`GetAllInstruments()`) for reference validation and auto-fill support.
   - Enforced all required field validations:
     1. **Booking ID**: Required, must exist in CIF Booking records (`bookingId` / `newBookingId`).
     2. **Instrument Name / ID**: Required, must correspond to a valid CIF instrument.
     3. **Number of Samples**: Required positive integer (`>= 1`).
     4. **Amount**: Required decimal (`> 0`, up to 2 decimal places).
     5. **Candidate Email ID**: Required valid email format.
     6. **University / Institution**: Required non-empty text (with `<datalist>` suggestions).
     7. **User Type (Internal / External)**: Required radio button (`Yes` / `No`).
     8. **Payment Date**: Required valid date, cannot be a future date.
     9. **Payment Proof**: Required file upload accepting only `PDF`, `JPG`, `JPEG`, `PNG`.
     10. **Remarks**: Required non-empty textarea (max 1500 characters).

4. **Create Offline Payment Portal Template & Styles**
   - Files:
     - `src/app/views/pages/AdminDashboard/OfflinePaymentPortal/offline-payment-portal.component.html`
     - `src/app/views/pages/AdminDashboard/OfflinePaymentPortal/offline-payment-portal.component.css`
   - Built the single-page **Offline Payment Portal** form and the **Offline Payment Records** table with search, items-per-page selector, pagination, View Proof, Edit, and Delete actions.
   - Fixed `ng-select` dropdown UI (`instrument-ng-select` styles) to match Bootstrap `form-control` borders/height and prevent transparent dropdown overlap.

5. **Configure Module, Routing & Admin Dashboard Menu**
   - File: `src/app/views/pages/AdminDashboard/OfflinePaymentPortal/offline-payment-portal.module.ts` — Created `OfflinePaymentPortalModule` with `NgSelectModule`, `ReactiveFormsModule`, `FormsModule`, `AdminDashboardModule`, and child route.
   - File: `src/app/app-routing.module.ts` — Added lazy-loaded route `OfflinePaymentPortal`.
   - File: `src/app/views/pages/AdminDashboard/AdminDashboard/AdminDashboard.component.html` — Added **Offline Payment Portal** menu item under **User & Payments**.

6. **Verify Frontend Build**
   - Ran `npx ng build --configuration development` — succeeded with exit code `0`.

---

## 2. Backend Tasks (`d:\Projects\CIF-Web-Api-dot-net-9\Controller.CIF`)

*(All backend additions marked with `added on 18-dec-26` comments.)*

7. **Add Backend Request/Response Model**
   - File: `Model/LpuCIFModel.cs`
   - Added `CIFOfflinePaymentModel` mapping all form fields, Base64 file payload (`PaymentProofData`), file URL (`PaymentProofUrl`), `LoginName`, and SP return fields (`ReturnData`, `ReturnId`, `Msg`).

8. **Add Service Interface Contract**
   - File: `Services/interfaces/ILpuCIFServices.cs`
   - Added `OfflinePaymentCrudOperation([FromForm] CIFOfflinePaymentModel OfflinePayment)`.

9. **Implement Service Layer & Stored Procedure Call**
   - File: `Services/LpuCIFServices.cs`
   - Implemented `OfflinePaymentCrudOperation` mapping all `DynamicParameters` to stored procedure `pCIFOfflinePaymentCrud` via `_commonRepo.GetSingle(..., "LpuWebConnectionString")`.

10. **Add Controller Endpoint & FTP File Upload**
    - File: `Controller/LpuCIFController.cs`
    - Added `[HttpPost] OfflinePaymentCrudOperation([FromForm] CIFOfflinePaymentModel OfflinePayment)`.
    - Handled `View`/`Delete` directly and decoded Base64 `PaymentProofData` to upload payment proof files to FTP (`webftp/CIFDocuments/`) on `Insert`/`Update`.

11. **Verify Backend Build**
    - Ran `dotnet build "d:\Projects\CIF-Web-Api-dot-net-9\LPUWebApi\CIFWebAPI.sln" --no-restore` — succeeded with `0 Error(s)`.

---

## 3. Database Tasks (`SQL Server` — `LpuWebConnectionString`)

12. **Create Table & Stored Procedure (Deployment Pending on DB Server)**
    - Create table `dbo.CIFOfflinePaymentDetails`.
    - Create stored procedure `dbo.pCIFOfflinePaymentCrud` supporting `View`, `Insert`, `Update`, and `Delete` (soft delete) actions.
    - Verify end-to-end API + UI integration against the live database once the SQL script is executed.

