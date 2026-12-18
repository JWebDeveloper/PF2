# Software Requirement Specifications (SRS)
## Offline Payment Management System
### Offline Payment against the CIF Bookings (Backlogs)

---

## 1. Document Overview

| Attribute | Details |
| :--- | :--- |
| **System Name** | Offline Payment Management System |
| **Module / Feature** | Offline Payment against the CIF Bookings (Backlogs) |
| **Target Application** | CIF Web Portal (`CIF-New` — Angular 14) |
| **Document Type** | Software Requirement Specifications (SRS) for Backlog Implementation |
| **Status** | Draft for Review |
| **Date** | 2026-12-18 |

---

## 2. Purpose & Scope

### 2.1 Purpose
The **Offline Payment Management System** enables authorized CIF personnel to record, update, and audit offline payments (e.g., bank transfer, NEFT/RTGS, demand draft, cash, or institutional adjustment) made against Central Instrumentation Facility (CIF) bookings, specifically targeting **backlog entries** that were not processed through the online payment gateway.

### 2.2 Scope
- Restrict access to the Offline Payment Management System behind user authentication.
- Provide a dedicated **Insert / Update Offline Payment** page capturing booking, instrument, candidate, university, payment, and proof details.
- Automatically record audit metadata (`UpdatedOn`, `UpdatedBy`) alongside `Remarks` whenever payment details are inserted or updated.

---

## 3. User Roles & Authentication Requirements

### 3.1 Authentication Gate (Requirement #3)
- **FR-AUTH-01:** The Offline Payment Management System portal and the Insert/Update Payment page **must require user authentication**.
- **FR-AUTH-02:** Unauthenticated users attempting to navigate directly to the page URL must be blocked by the route guard (e.g., `AuthGuard` checking a valid session/access token) and redirected to the login page.
- **FR-AUTH-03:** All backend API endpoints supporting this module must validate the authenticated user's token/session and reject unauthenticated requests with `HTTP 401 Unauthorized` (and `HTTP 403 Forbidden` if the user lacks sufficient role permissions).
- **FR-AUTH-04:** The authenticated user's identity (User ID / Email / Username) must be available in session context to populate `UpdatedBy` during insert and update operations.

### 3.2 Authorized Roles
- **CIF Admin / Authorized Staff:** Permitted to view, insert, and update offline payment records for CIF booking backlogs.

---

## 4. Functional Requirements

### 4.1 Page Modes: Insert & Update (Requirement #2)
The system shall provide a unified (or mode-switched) **Offline Payment Details** page supporting both:
1. **Insert Mode:** Create a new offline payment record against a CIF booking backlog.
2. **Update Mode:** Load an existing offline payment record (e.g., by `Booking Id` or from a backlog list), modify any editable fields, optionally replace the payment proof file, and save changes.

---

### 4.2 Form Field Specifications (Requirement #2: #A – #I & #4)

| Ref | Field Name | Input Control | Data Type | Required | Validation & Behavior Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **#A** | **Booking Id** | Text input / Searchable dropdown | String | Yes | Must be non-empty. On Update mode, used as the primary lookup key (read-only once loaded, or validated against existing bookings). |
| **#B** | **Instrument Name or Id** | Dropdown / Autocomplete / Text input | String | Yes | Identifies the CIF instrument associated with the booking (e.g., Instrument Name and/or Instrument ID). Must not be empty. |
| **#C** | **No. of Samples** | Numeric input | Integer | Yes | Must be a positive integer (`>= 1`). Reject negative, zero, or non-numeric values. |
| **#D** | **Amount** | Numeric / Currency input | Decimal (`number`) | Yes | Must be a positive amount (`> 0`), supporting up to 2 decimal places. |
| **#E** | **Candidate Email Id** | Email input | String (Email) | Yes | Must conform to valid email format (`user@domain.ext`). |
| **#F1** | **University** | Text input / Dropdown | String | Yes | Name of the candidate's university or institution. Must not be empty. |
| **#F2** | **Internal or External (Yes/No)** | Radio button / Toggle / Select (`Yes` / `No`, or `Internal` / `External` mapped to Yes/No) | Boolean / Enum (`Yes` / `No`) | Yes | Explicitly indicates whether the candidate/booking is Internal (`Yes`) or External (`No`). Must have a selected value before submission. |
| **#G** | **Payment Date** | Date picker | Date (`YYYY-MM-DD`) | Yes | Valid calendar date representing when the offline payment was made. Should not allow invalid date formats; optionally restrict future dates. |
| **#H** | **Payment Proof (File Upload)** | File upload input | File (Binary / Multipart) | Yes (on Insert); Optional (on Update if existing proof is retained) | Accepted formats: `.pdf`, `.jpg`, `.jpeg`, `.png`. Recommended max file size: e.g., `5 MB`. Display selected filename and, in Update mode, a link/preview for the previously uploaded proof. |
| **#4** | **Remarks** | Textarea / Text input | String | Yes (or Optional per policy; recommended required for backlog/updates) | Free-text field to record payment mode/reference (e.g., NEFT UTR, DD No., Cash receipt) and reason for insert/update. |
| **#I** | **Submit Button** | Primary Action Button | Action | N/A | Triggers client-side validation, disables during submission to prevent duplicate requests, and submits the form to insert or update the record. |

> **Note:** In the original backlog request, both `University` and `Internal or External (yes/no)` were labeled `#F`; they are tracked as **#F1** and **#F2** above so both fields are implemented distinctly.

---

### 4.3 Audit Trail & Data Update Rules (Requirement #4)
Whenever payment details are **inserted** or **updated** via the form:
- **`UpdatedOn`:** Automatically populated with the current date and timestamp (ISO-8601 / UTC server timestamp preferred) at the time of submission.
- **`UpdatedBy`:** Automatically populated with the authenticated user's identifier (e.g., User ID, Username, or Email from the active login session). This field must **not** be freely spoofable by end users.
- **`Remarks`:** Stored alongside the payment record to capture audit notes, offline transaction references, or backlog justification.
- **On Insert:** Set `UpdatedOn`, `UpdatedBy`, and `Remarks` (and optionally `CreatedOn` / `CreatedBy` if the backend schema tracks creation separately).
- **On Update:** Overwrite `UpdatedOn` and `UpdatedBy` with the latest modification timestamp and current authenticated user, and save the updated `Remarks`.

---

## 5. Logical Data Model

The backend persistence layer and frontend DTO shall support the following structure for an offline payment record:

| Column / Property | Type | Nullable | Description |
| :--- | :--- | :--- | :--- |
| `Id` | `number / GUID` | No | Primary key of the offline payment record |
| `BookingId` | `string` | No | CIF Booking identifier (#A) |
| `InstrumentIdOrName` | `string` | No | Instrument Name or ID (#B) |
| `NoOfSamples` | `number (int)` | No | Number of samples (#C) |
| `Amount` | `number (decimal)` | No | Payment amount (#D) |
| `CandidateEmailId` | `string` | No | Candidate email address (#E) |
| `University` | `string` | No | University / Institution name (#F1) |
| `IsInternal` | `boolean` (`Yes`/`No`) | No | Internal or External indicator (#F2) |
| `PaymentDate` | `Date` | No | Date of offline payment (#G) |
| `PaymentProofPath` / `FileUrl` | `string` | No | Stored path or URL of uploaded proof (#H) |
| `Remarks` | `string` | Yes/No | Remarks / offline payment notes (#4) |
| `UpdatedOn` | `DateTime` | No | Timestamp of insert/update (#4) |
| `UpdatedBy` | `string` | No | Authenticated user ID/email (#4) |

---

## 6. API & Integration Requirements (High-Level)

| Operation | Method | Endpoint (Suggested) | Payload / Behavior |
| :--- | :--- | :--- | :--- |
| **Insert Offline Payment** | `POST` | `/api/cif/offline-payments` | `multipart/form-data` containing all form fields (#A–#H), `Remarks`, and authenticated user context. Server sets `UpdatedOn` and `UpdatedBy`. |
| **Update Offline Payment** | `PUT` / `PATCH` | `/api/cif/offline-payments/{id}` | `multipart/form-data` (or JSON if file unchanged). Updates fields, replaces proof if a new file is uploaded, and refreshes `UpdatedOn`, `UpdatedBy`, and `Remarks`. |
| **Get Payment by Booking / Id** | `GET` | `/api/cif/offline-payments/{bookingId}` | Returns existing payment details so the form can pre-populate in Update mode. |

---

## 7. Non-Functional Requirements

1. **Security:**
   - All routes and APIs must enforce authentication.
   - File uploads must validate MIME type and file extension on both client and server to prevent malicious file uploads.
   - Input fields must be sanitized against XSS and injection attacks.
2. **Usability & Feedback:**
   - Display clear, field-level validation errors before allowing submission.
   - Show a loading indicator and disable the **Submit** button while the API request is in flight.
   - Display a clear success or error notification (e.g., SweetAlert / toast) upon completion.
3. **Reliability & Auditability:**
   - `UpdatedOn` and `UpdatedBy` must always reflect the exact time and authenticated user of the latest insert/update.

---

## 8. Acceptance Criteria (Backlog Verification Checklist)

- [ ] **AC-1 (System Naming):** The portal/module is titled **Offline Payment Management System**.
- [ ] **AC-2 (Authentication):** Accessing the page without being logged in redirects to the login screen; authenticated users can access the page.
- [ ] **AC-3 (Form Fields):** The Insert/Update page includes all required fields: Booking Id, Instrument Name or Id, No. of Samples, Amount, Candidate Email Id, University, Internal or External (Yes/No), Payment Date, Payment Proof (File Upload), Remarks, and Submit button.
- [ ] **AC-4 (Insert Flow):** Submitting valid data with a payment proof file creates a new offline payment record and persists `UpdatedOn`, `UpdatedBy` (current authenticated user), and `Remarks`.
- [ ] **AC-5 (Update Flow):** Loading an existing record, modifying details (with or without replacing the proof file), and clicking Submit updates the record and refreshes `UpdatedOn`, `UpdatedBy`, and `Remarks`.
- [ ] **AC-6 (Validation):** Missing required fields, invalid email, non-positive sample count/amount, or unsupported file types are blocked with clear validation messages.

