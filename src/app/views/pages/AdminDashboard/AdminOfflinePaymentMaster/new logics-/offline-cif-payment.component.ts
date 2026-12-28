// import { HttpErrorResponse } from '@angular/common/http';
// import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
// import { FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';
// import { Router } from '@angular/router';
// import { CookieService } from 'ngx-cookie-service';
// import { Subject, takeUntil } from 'rxjs';
// import Swal from 'sweetalert2';
// import * as XLSX from 'xlsx';

// import { parseRows, repeatedRows, rowError } from './excel-parser';
// import { CifInstrument, PreviewRow, RowResult, SaveResponse } from './offline-cif-payment.models';
// import { OfflineCifPaymentService } from './offline-cif-payment.service';

// type StatusFilter = 'all' | 'noEmail' | 'problem' | 'repeated' | 'saved' | 'failed';
// type SingleField =
//   | 'bookingId' | 'instrumentId' | 'noOfSamples' | 'amount' | 'userEmailId'
//   | 'university' | 'userType' | 'paymentDate' | 'remarks';

// /** A required text control that resets back to ''. */
// const requiredText = (...extra: ValidatorFn[]) =>
//   new FormControl('', { nonNullable: true, validators: [Validators.required, ...extra] });

// @Component({
//   selector: 'app-offline-cif-payment',
//   templateUrl: './offline-cif-payment.component.html',
//   styleUrls: ['./offline-cif-payment.component.scss'],
// })
// export class OfflineCifPaymentComponent implements OnInit, OnDestroy {
//   @ViewChild('proofInput') proofInput?: ElementRef<HTMLInputElement>;

//   private readonly destroy$ = new Subject<void>();

//   adminEmail = '';
//   adminName = '';
//   userRole = '';
//   userEmail = '';
//   candidateName = '';

//   tab: 'upload' | 'single' = 'upload';
//   instruments: CifInstrument[] = [];
//   rows: PreviewRow[] = [];
//   results = new Map<number, RowResult>();
//   updateUnpaid = false;
//   paymentYear = new Date().getFullYear(); // the Excel sheet has months only
//   readonly templateUrl = 'assets/CIF_Offline_Payment_Template.xlsx';
//   busy = false;
//   dragging = false;
//   fileName = '';
//   filterText = '';
//   statusFilter: StatusFilter = 'all';
//   page = 1;
//   readonly pageSize = 50;
//   readonly rowError = rowError;
//   readonly statusFilters: { id: StatusFilter; label: string }[] = [
//     { id: 'all', label: 'All' },
//     { id: 'noEmail', label: 'No email' },
//     { id: 'problem', label: 'Needs fixing' },
//     { id: 'repeated', label: 'Repeated' },
//     { id: 'saved', label: 'Saved' },
//     { id: 'failed', label: 'Failed' },
//   ];

//   // Worked out once per change by refresh(), not on every screen update.
//   filteredRows: PreviewRow[] = [];
//   pageRows: PreviewRow[] = [];
//   selected: PreviewRow[] = [];
//   repeated = new Set<number>();
//   counts: Record<StatusFilter, number> = { all: 0, noEmail: 0, problem: 0, repeated: 0, saved: 0, failed: 0 };
//   total = 0;
//   pageCount = 1;
//   allSelected = false;

//   proof: File | null = null;
//   proofError = '';
//   readonly today = new Date().toLocaleDateString('en-CA'); // yyyy-MM-dd, local time

//   readonly form = new FormGroup({
//     bookingId: requiredText(Validators.pattern(/^\d{1,9}$/)),
//     instrumentId: requiredText(),
//     noOfSamples: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]),
//     amount: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
//     userEmailId: requiredText(Validators.email, Validators.maxLength(50)),
//     university: requiredText(),
//     userType: new FormControl<'' | 'Internal' | 'External'>('', { nonNullable: true, validators: Validators.required }),
//     paymentDate: requiredText(),
//     remarks: requiredText(Validators.maxLength(150)),
//   });

//   constructor(
//     private readonly cookieService: CookieService,
//     private readonly router: Router,
//     private readonly api: OfflineCifPaymentService,
//   ) {}

//   trackByRowNo(_index: number, row: PreviewRow): number {
//     return row.rowNo;
//   }

//   trackByInstrumentId(_index: number, inst: CifInstrument): string {
//     return inst.id;
//   }

//   ngOnInit(): void {
//     this.loadSession();
//     if (!this.userEmail) return;
//     this.api
//       .getInstruments()
//       .pipe(takeUntil(this.destroy$))
//       .subscribe({
//         next: (list) => (this.instruments = list),
//         error: (e) => this.showError(e),
//       });
//   }

//   ngOnDestroy(): void {
//     this.destroy$.next();
//     this.destroy$.complete();
//   }

//   private loadSession(): void {
//     const raw = this.cookieService.get('authData');

//     if (!raw || raw.trim().length === 0) {
//       Swal.fire({ title: 'Session Expired', text: 'Please login again.', icon: 'warning' });
//       this.router.navigate(['/Home']);
//       return;
//     }

//     try {
//       const c = JSON.parse(raw);
//       this.adminEmail = c.EmailId ?? '';
//       this.adminName = c.CandidateName ?? '';
//       this.userRole = c.UserRole ?? '';
//       this.userEmail = c.EmailId ?? '';
//       this.candidateName = c.CandidateName ?? '';
//     } catch {
//       Swal.fire({ title: 'Session Error', text: 'Invalid session. Please login again.', icon: 'error' });
//       this.cookieService.delete('authData');
//       this.router.navigate(['/Home']);
//     }
//   }

//   // ---------- Tab 1: Excel upload ----------
//   onExcel(event: Event): void {
//     const input = event.target as HTMLInputElement;
//     const file = input.files?.[0];
//     input.value = ''; // allows choosing the same file again
//     if (file) this.readExcel(file);
//   }

//   onDragOver(event: DragEvent): void {
//     event.preventDefault(); // without this the browser opens the file
//     this.dragging = !this.busy;
//   }

//   onDrop(event: DragEvent): void {
//     event.preventDefault();
//     this.dragging = false;
//     const file = event.dataTransfer?.files?.[0];
//     if (!file || this.busy) return;
//     if (!/\.xlsx?$/i.test(file.name)) {
//       Swal.fire('Cannot read file', 'Choose an .xlsx or .xls file.', 'error');
//       return;
//     }
//     this.readExcel(file);
//   }

//   private async readExcel(file: File): Promise<void> {
//     try {
//       if (!this.instruments.length) throw new Error('Instrument list is not loaded yet.');
//       const book = XLSX.read(await file.arrayBuffer());
//       const find = (wanted: string) => book.SheetNames.find((n) => n.trim().toLowerCase() === wanted);
//       const name = find('upload') ?? find('sheet2')
//         ?? (book.SheetNames.length === 1 ? book.SheetNames[0] : undefined);
//       if (!name) throw new Error('The workbook has no "Upload" or "Sheet2" sheet.');

//       const data = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name], {
//         header: 1, raw: true, defval: null,
//       });
//       this.results = new Map();
//       this.filterText = '';
//       this.statusFilter = 'all';
//       this.page = 1;
//       this.rows = parseRows(data, this.instruments);
//       this.fileName = file.name;
//       this.refresh();
//     } catch (e) {
//       this.rows = [];
//       this.fileName = '';
//       this.refresh();
//       Swal.fire('Cannot read file', (e as Error).message, 'error');
//     }
//   }

//   isSaved(r: PreviewRow): boolean {
//     const res = this.results.get(r.rowNo);
//     if (!res || res.paymentAction === 'Failed') return false;
//     return [res.paymentAction, res.bookingAction].some((a) => a === 'Inserted' || a === 'Updated');
//   }

//   isFailed(r: PreviewRow): boolean {
//     return this.results.get(r.rowNo)?.paymentAction === 'Failed';
//   }

//   canSelect(r: PreviewRow): boolean {
//     return !rowError(r) && !this.isSaved(r);
//   }

//   rowClass(r: PreviewRow): string {
//     if (this.isSaved(r)) return 'table-success';
//     if (rowError(r) || this.isFailed(r)) return 'table-danger';
//     return this.repeated.has(r.rowNo) ? 'table-warning' : '';
//   }

//   badgeClass(action: string): string {
//     switch (action) {
//       case 'Inserted':
//       case 'Updated': return 'bg-success';
//       case 'Failed': return 'bg-danger';
//       default: return 'bg-secondary';
//     }
//   }

//   setFilter(status: StatusFilter): void {
//     this.statusFilter = status;
//     this.page = 1;
//     this.refresh();
//   }

//   search(text: string): void {
//     this.filterText = text;
//     this.page = 1;
//     this.refresh();
//   }

//   goTo(page: number): void {
//     this.page = page;
//     this.refresh();
//   }

//   patchRow(rowNo: number, change: Partial<PreviewRow>): void {
//     // an edited row gets a fresh status
//     if (!('selected' in change)) this.results.delete(rowNo);
//     this.rows = this.rows.map((r) => {
//       if (r.rowNo !== rowNo) return r;
//       const next = { ...r, ...change };
//       if (rowError(next)) next.selected = false;
//       else if (rowError(r)) next.selected = true; // just fixed
//       return next;
//     });
//     this.refresh();
//   }

//   /** Ticks every matching row, on all pages. */
//   toggleAll(checked: boolean): void {
//     const visible = new Set(this.filteredRows.map((r) => r.rowNo));
//     this.rows = this.rows.map((r) =>
//       visible.has(r.rowNo) ? { ...r, selected: checked && this.canSelect(r) } : r,
//     );
//     this.refresh();
//   }

//   downloadResults(): void {
//     const sheet = XLSX.utils.json_to_sheet(this.rows.map((r) => {
//       const res = this.results.get(r.rowNo);
//       return {
//         'Excel row': r.rowNo, 'Form no.': r.bookingId, Instrument: r.instrumentName, Name: r.candidateName,
//         Amount: r.amount, Email: r.userEmailId, Payment: res?.paymentAction ?? 'Not submitted',
//         Booking: res?.bookingAction ?? 'Not submitted', Message: res?.message || rowError(r),
//       };
//     }));
//     const book = XLSX.utils.book_new();
//     XLSX.utils.book_append_sheet(book, sheet, 'Result');
//     XLSX.writeFile(book, `offline-cif-result-${this.today}.xlsx`);
//   }

//   private matches(r: PreviewRow, status: StatusFilter): boolean {
//     switch (status) {
//       case 'noEmail': return !r.userEmailId && !this.isSaved(r);
//       case 'problem': return !!rowError(r);
//       case 'repeated': return this.repeated.has(r.rowNo);
//       case 'saved': return this.isSaved(r);
//       case 'failed': return this.isFailed(r);
//       default: return true;
//     }
//   }

//   private refresh(): void {
//     this.repeated = repeatedRows(this.rows);
//     for (const f of this.statusFilters) {
//       this.counts[f.id] = this.rows.filter((r) => this.matches(r, f.id)).length;
//     }
//     const q = this.filterText.trim().toLowerCase();
//     this.filteredRows = this.rows.filter((r) =>
//       this.matches(r, this.statusFilter) && (!q || [
//         r.rowNo, r.month, r.bookingId, r.instrumentName, r.amount, r.transactionNo,
//         r.candidateName, r.university, r.userType, r.paidStatus, r.userEmailId,
//       ].some((v) => String(v ?? '').toLowerCase().includes(q))),
//     );
//     this.pageCount = Math.max(1, Math.ceil(this.filteredRows.length / this.pageSize));
//     this.page = Math.min(this.page, this.pageCount);
//     this.pageRows = this.filteredRows.slice((this.page - 1) * this.pageSize, this.page * this.pageSize);
//     this.selected = this.rows.filter((r) => r.selected);
//     this.total = this.selected.reduce((sum, r) => sum + r.amount, 0);
//     const selectable = this.filteredRows.filter((r) => this.canSelect(r));
//     this.allSelected = selectable.length > 0 && selectable.every((r) => r.selected);
//   }

//   async submitUpload(): Promise<void> {
//     const chosen = this.selected;
//     if (!chosen.length || this.busy) return;
//     if (!Number.isInteger(this.paymentYear) || this.paymentYear < 2020 || this.paymentYear > new Date().getFullYear()) {
//       Swal.fire('Check the year', 'Enter the year the payments belong to.', 'warning');
//       return;
//     }

//     const confirm = await Swal.fire({
//       title: `Submit ${chosen.length} record(s)?`,
//       text: `Payment year: ${this.paymentYear}. Total amount: ${this.total}. Rows without email: ${chosen.filter((r) => !r.userEmailId).length}.`,
//       icon: 'question',
//       showCancelButton: true,
//       confirmButtonText: 'Submit',
//     });
//     if (!confirm.isConfirmed) return;

//     this.send({
//       updateExistingUnpaid: this.updateUnpaid,
//       isSingleEntry: false,
//       paymentYear: this.paymentYear,
//       rows: chosen.map(({ instrumentName, paidStatus, selected, ...row }) => row),
//     }, undefined, (res) => {
//       for (const r of res.rows) this.results.set(r.rowNo, r);
//       // Keep only failed rows ticked, ready to correct and resubmit.
//       const failed = new Set(res.rows.filter((r) => r.paymentAction === 'Failed').map((r) => r.rowNo));
//       this.rows = this.rows.map((r) => ({ ...r, selected: failed.has(r.rowNo) }));
//       this.refresh();
//     });
//   }

//   // ---------- Tab 2: single entry ----------
//   onProof(event: Event): void {
//     const file = (event.target as HTMLInputElement).files?.[0] ?? null;
//     let error = '';
//     if (file && !/\.(pdf|jpe?g|png)$/i.test(file.name)) error = 'Only PDF, JPG, JPEG or PNG.';
//     else if (file && file.size > 5 * 1024 * 1024) error = 'File is larger than 5 MB.';
//     this.proofError = error;
//     this.proof = error ? null : file;
//   }

//   invalid(name: SingleField): boolean {
//     const c = this.form.controls[name];
//     return c.invalid && c.touched;
//   }

//   submitSingle(): void {
//     if (!this.proof && !this.proofError) this.proofError = 'Payment proof is required.';
//     if (this.form.invalid || !this.proof) {
//       this.form.markAllAsTouched();
//       return;
//     }
//     if (this.busy) return;

//     const v = this.form.getRawValue();
//     this.send({
//       updateExistingUnpaid: this.updateUnpaid,
//       isSingleEntry: true,
//       rows: [{
//         ...v,
//         rowNo: 1,
//         noOfSamples: v.noOfSamples!,
//         amount: v.amount!,
//         userType: v.userType as 'Internal' | 'External',
//       }],
//     }, this.proof, (res) => {
//       if (res.success) this.resetSingle();
//     });
//   }

//   resetSingle(): void {
//     this.form.reset();
//     this.proof = null;
//     this.proofError = '';
//     const el = this.proofInput?.nativeElement;
//     if (el) el.value = '';
//   }

//   // ---------- shared ----------
//   private send(
//     body: Omit<Parameters<OfflineCifPaymentService['save']>[0], 'loginEmailId'>,
//     proof: File | undefined,
//     done: (res: SaveResponse) => void,
//   ): void {
//     this.busy = true;
//     this.api
//       .save({ loginEmailId: this.userEmail, ...body }, proof)
//       .pipe(takeUntil(this.destroy$))
//       .subscribe({
//       next: (res) => {
//         this.busy = false;
//         done(res);
//         const title = res.failed ? (res.inserted + res.updated ? 'Partly saved' : 'Failed')
//           : res.success ? 'Success' : 'Nothing saved';
//         const detail = body.isSingleEntry ? res.rows[0]?.message ?? '' : '';
//         Swal.fire(title, `${res.message} ${detail}`, res.failed ? 'error' : res.success ? 'success' : 'info');
//       },
//       error: (e) => {
//         this.busy = false;
//         this.showError(e);
//       },
//     });
//   }

//   private showError(e: HttpErrorResponse): void {
//     Swal.fire('Failed', e.error?.message ?? 'Server could not be reached.', 'error');
//   }
// }

// // import { HttpErrorResponse } from '@angular/common/http';
// // import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
// // import { FormBuilder, Validators } from '@angular/forms';
// // import { Router } from '@angular/router';
// // import { CookieService } from 'ngx-cookie-service';
// // import { Subject } from 'rxjs';
// // import { takeUntil } from 'rxjs/operators';
// // import Swal from 'sweetalert2';
// // import * as XLSX from 'xlsx';

// // import { parseRows, repeatedRows, rowError } from './excel-parser';
// // import { CifInstrument, PreviewRow, RowResult, SaveResponse } from './offline-cif-payment.models';
// // import { OfflineCifPaymentService } from './offline-cif-payment.service';

// // type StatusFilter = 'all' | 'noEmail' | 'problem' | 'repeated' | 'saved' | 'failed';

// // @Component({
// //   selector: 'app-offline-cif-payment',
// //   templateUrl: './offline-cif-payment.component.html',
// //   styleUrls: ['./offline-cif-payment.component.scss'],
// // })
// // export class OfflineCifPaymentComponent implements OnInit, OnDestroy {
// //   @ViewChild('proofInput') proofInput?: ElementRef<HTMLInputElement>;

// //   private readonly destroy$ = new Subject<void>();

// //   adminEmail = '';
// //   adminName = '';
// //   userRole = '';
// //   userEmail = '';
// //   candidateName = '';

// //   tab: 'upload' | 'single' = 'upload';
// //   instruments: CifInstrument[] = [];
// //   rows: PreviewRow[] = [];
// //   results = new Map<number, RowResult>();
// //   updateUnpaid = false;
// //   busy = false;
// //   filterText = '';
// //   statusFilter: StatusFilter = 'all';
// //   page = 1;
// //   readonly pageSize = 50;
// //   readonly rowError = rowError;
// //   readonly statusFilters: { id: StatusFilter; label: string }[] = [
// //     { id: 'all', label: 'All' },
// //     { id: 'noEmail', label: 'No email' },
// //     { id: 'problem', label: 'Needs fixing' },
// //     { id: 'repeated', label: 'Repeated' },
// //     { id: 'saved', label: 'Saved' },
// //     { id: 'failed', label: 'Failed' },
// //   ];

// //   // Worked out once per change by refresh(), not on every screen update.
// //   filteredRows: PreviewRow[] = [];
// //   pageRows: PreviewRow[] = [];
// //   selected: PreviewRow[] = [];
// //   repeated = new Set<number>();
// //   counts: Record<StatusFilter, number> = { all: 0, noEmail: 0, problem: 0, repeated: 0, saved: 0, failed: 0 };
// //   total = 0;
// //   pageCount = 1;
// //   allSelected = false;

// //   proof: File | null = null;
// //   proofError = '';
// //   readonly today = new Date().toLocaleDateString('en-CA'); // yyyy-MM-dd, local time

// //   readonly form = this.fb.nonNullable.group({
// //     instrumentId: ['', Validators.required],
// //     noOfSamples: [null as number | null, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
// //     amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
// //     userEmailId: ['', [Validators.required, Validators.email, Validators.maxLength(50)]],
// //     university: ['', Validators.required],
// //     userType: ['' as '' | 'Internal' | 'External' | 'Industry', Validators.required],
// //     paymentDate: ['', Validators.required],
// //     remarks: ['', [Validators.required, Validators.maxLength(150)]],
// //   });

// //   constructor(
// //     private readonly cookieService: CookieService,
// //     private readonly router: Router,
// //     private readonly api: OfflineCifPaymentService,
// //     private readonly fb: FormBuilder,
// //   ) {}

// //   trackByRowNo(_index: number, row: PreviewRow): number {
// //     return row.rowNo;
// //   }

// //   trackByInstrumentId(_index: number, inst: CifInstrument): string {
// //     return inst.id;
// //   }

// //   ngOnInit(): void {
// //     this.loadSession();
// //     if (!this.userEmail) return;
// //     this.api
// //       .getInstruments()
// //       .pipe(takeUntil(this.destroy$))
// //       .subscribe({
// //         next: (list) => (this.instruments = list),
// //         error: (e) => this.showError(e),
// //       });
// //   }

// //   ngOnDestroy(): void {
// //     this.destroy$.next();
// //     this.destroy$.complete();
// //   }

// //   private loadSession(): void {
// //     const raw = this.cookieService.get('authData');

// //     if (!raw || raw.trim().length === 0) {
// //       Swal.fire({ title: 'Session Expired', text: 'Please login again.', icon: 'warning' });
// //       this.router.navigate(['/Home']);
// //       return;
// //     }

// //     try {
// //       const c = JSON.parse(raw);
// //       this.adminEmail = c.EmailId ?? '';
// //       this.adminName = c.CandidateName ?? '';
// //       this.userRole = c.UserRole ?? '';
// //       this.userEmail = c.EmailId ?? '';
// //       this.candidateName = c.CandidateName ?? '';
// //     } catch {
// //       Swal.fire({ title: 'Session Error', text: 'Invalid session. Please login again.', icon: 'error' });
// //       this.cookieService.delete('authData');
// //       this.router.navigate(['/Home']);
// //     }
// //   }

// //   // ---------- Tab 1: Excel upload ----------
// //   async onExcel(event: Event): Promise<void> {
// //     const input = event.target as HTMLInputElement;
// //     const file = input.files?.[0];
// //     input.value = ''; // allows choosing the same file again
// //     if (!file) return;

// //     try {
// //       if (!this.instruments.length) throw new Error('Instrument list is not loaded yet.');
// //       const book = XLSX.read(await file.arrayBuffer());
// //       const name = book.SheetNames.find((n) => n.trim().toLowerCase() === 'sheet2')
// //         ?? (book.SheetNames.length === 1 ? book.SheetNames[0] : undefined);
// //       if (!name) throw new Error('The workbook has no "Sheet2".');

// //       const data = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name], {
// //         header: 1, raw: true, defval: null,
// //       });
// //       this.results = new Map();
// //       this.filterText = '';
// //       this.statusFilter = 'all';
// //       this.page = 1;
// //       this.rows = parseRows(data, this.instruments);
// //       this.refresh();
// //     } catch (e) {
// //       this.rows = [];
// //       this.refresh();
// //       Swal.fire('Cannot read file', (e as Error).message, 'error');
// //     }
// //   }

// //   isSaved(r: PreviewRow): boolean {
// //     const res = this.results.get(r.rowNo);
// //     if (!res || res.paymentAction === 'Failed') return false;
// //     return [res.paymentAction, res.bookingAction].some((a) => a === 'Inserted' || a === 'Updated');
// //   }

// //   isFailed(r: PreviewRow): boolean {
// //     return this.results.get(r.rowNo)?.paymentAction === 'Failed';
// //   }

// //   canSelect(r: PreviewRow): boolean {
// //     return !rowError(r) && !this.isSaved(r);
// //   }

// //   setFilter(status: StatusFilter): void {
// //     this.statusFilter = status;
// //     this.page = 1;
// //     this.refresh();
// //   }

// //   search(text: string): void {
// //     this.filterText = text;
// //     this.page = 1;
// //     this.refresh();
// //   }

// //   goTo(page: number): void {
// //     this.page = page;
// //     this.refresh();
// //   }

// //   patchRow(rowNo: number, change: Partial<PreviewRow>): void {
// //     // an edited row gets a fresh status
// //     if (!('selected' in change)) this.results.delete(rowNo);
// //     this.rows = this.rows.map((r) => {
// //       if (r.rowNo !== rowNo) return r;
// //       const next = { ...r, ...change };
// //       if (rowError(next)) next.selected = false;
// //       else if (rowError(r)) next.selected = true; // just fixed
// //       return next;
// //     });
// //     this.refresh();
// //   }

// //   /** Ticks every matching row, on all pages. */
// //   toggleAll(checked: boolean): void {
// //     const visible = new Set(this.filteredRows.map((r) => r.rowNo));
// //     this.rows = this.rows.map((r) =>
// //       visible.has(r.rowNo) ? { ...r, selected: checked && this.canSelect(r) } : r,
// //     );
// //     this.refresh();
// //   }

// //   downloadResults(): void {
// //     const sheet = XLSX.utils.json_to_sheet(this.rows.map((r) => {
// //       const res = this.results.get(r.rowNo);
// //       return {
// //         'Excel row': r.rowNo, 'Form no.': r.bookingId, Instrument: r.instrumentName, Name: r.candidateName,
// //         Amount: r.amount, Email: r.userEmailId, Payment: res?.paymentAction ?? 'Not submitted',
// //         Booking: res?.bookingAction ?? 'Not submitted', Message: res?.message || rowError(r),
// //       };
// //     }));
// //     const book = XLSX.utils.book_new();
// //     XLSX.utils.book_append_sheet(book, sheet, 'Result');
// //     XLSX.writeFile(book, `offline-cif-result-${this.today}.xlsx`);
// //   }

// //   private matches(r: PreviewRow, status: StatusFilter): boolean {
// //     switch (status) {
// //       case 'noEmail': return !r.userEmailId && !this.isSaved(r);
// //       case 'problem': return !!rowError(r);
// //       case 'repeated': return this.repeated.has(r.rowNo);
// //       case 'saved': return this.isSaved(r);
// //       case 'failed': return this.isFailed(r);
// //       default: return true;
// //     }
// //   }

// //   private refresh(): void {
// //     this.repeated = repeatedRows(this.rows);
// //     for (const f of this.statusFilters) {
// //       this.counts[f.id] = this.rows.filter((r) => this.matches(r, f.id)).length;
// //     }
// //     const q = this.filterText.trim().toLowerCase();
// //     this.filteredRows = this.rows.filter((r) =>
// //       this.matches(r, this.statusFilter) && (!q || [
// //         r.rowNo, r.month, r.bookingId, r.instrumentName, r.amount, r.transactionNo,
// //         r.candidateName, r.university, r.userType, r.paidStatus, r.userEmailId,
// //       ].some((v) => String(v ?? '').toLowerCase().includes(q))),
// //     );
// //     this.pageCount = Math.max(1, Math.ceil(this.filteredRows.length / this.pageSize));
// //     this.page = Math.min(this.page, this.pageCount);
// //     this.pageRows = this.filteredRows.slice((this.page - 1) * this.pageSize, this.page * this.pageSize);
// //     this.selected = this.rows.filter((r) => r.selected);
// //     this.total = this.selected.reduce((sum, r) => sum + r.amount, 0);
// //     const selectable = this.filteredRows.filter((r) => this.canSelect(r));
// //     this.allSelected = selectable.length > 0 && selectable.every((r) => r.selected);
// //   }

// //   async submitUpload(): Promise<void> {
// //     const chosen = this.selected;
// //     if (!chosen.length || this.busy) return;

// //     const confirm = await Swal.fire({
// //       title: `Submit ${chosen.length} record(s)?`,
// //       text: `Total amount: ${this.total}. Rows without email: ${chosen.filter((r) => !r.userEmailId).length}.`,
// //       icon: 'question',
// //       showCancelButton: true,
// //       confirmButtonText: 'Submit',
// //     });
// //     if (!confirm.isConfirmed) return;

// //     this.send({
// //       updateExistingUnpaid: this.updateUnpaid,
// //       isSingleEntry: false,
// //       rows: chosen.map(({ month, instrumentName, paidStatus, selected, ...row }) => row),
// //     }, undefined, (res) => {
// //       for (const r of res.rows) this.results.set(r.rowNo, r);
// //       // Keep only failed rows ticked, ready to correct and resubmit.
// //       const failed = new Set(res.rows.filter((r) => r.paymentAction === 'Failed').map((r) => r.rowNo));
// //       this.rows = this.rows.map((r) => ({ ...r, selected: failed.has(r.rowNo) }));
// //       this.refresh();
// //     });
// //   }

// //   // ---------- Tab 2: single entry ----------
// //   onProof(event: Event): void {
// //     const file = (event.target as HTMLInputElement).files?.[0] ?? null;
// //     let error = '';
// //     if (file && !/\.(pdf|jpe?g|png)$/i.test(file.name)) error = 'Only PDF, JPG, JPEG or PNG.';
// //     else if (file && file.size > 5 * 1024 * 1024) error = 'File is larger than 5 MB.';
// //     this.proofError = error;
// //     this.proof = error ? null : file;
// //   }

// //   invalid(name: keyof typeof this.form.controls): boolean {
// //     const c = this.form.controls[name];
// //     return c.invalid && c.touched;
// //   }

// //   submitSingle(): void {
// //     if (!this.proof && !this.proofError) this.proofError = 'Payment proof is required.';
// //     if (this.form.invalid || !this.proof) {
// //       this.form.markAllAsTouched();
// //       return;
// //     }
// //     if (this.busy) return;

// //     const v = this.form.getRawValue();
// //     this.send({
// //       updateExistingUnpaid: this.updateUnpaid,
// //       isSingleEntry: true,
// //       rows: [{
// //         ...v,
// //         rowNo: 1,
// //         noOfSamples: v.noOfSamples!,
// //         amount: v.amount!,
// //         userType: v.userType as 'Internal' | 'External' | 'Industry',
// //       }],
// //     }, this.proof, (res) => {
// //       if (res.success) this.resetSingle();
// //     });
// //   }

// //   resetSingle(): void {
// //     this.form.reset();
// //     this.proof = null;
// //     this.proofError = '';
// //     const el = this.proofInput?.nativeElement;
// //     if (el) el.value = '';
// //   }

// //   // ---------- shared ----------
// //   private send(
// //     body: Omit<Parameters<OfflineCifPaymentService['save']>[0], 'loginEmailId'>,
// //     proof: File | undefined,
// //     done: (res: SaveResponse) => void,
// //   ): void {
// //     this.busy = true;
// //     this.api
// //       .save({ loginEmailId: this.userEmail, ...body }, proof)
// //       .pipe(takeUntil(this.destroy$))
// //       .subscribe({
// //       next: (res) => {
// //         this.busy = false;
// //         done(res);
// //         const title = res.failed ? (res.inserted + res.updated ? 'Partly saved' : 'Failed')
// //           : res.success ? 'Success' : 'Nothing saved';
// //         const detail = body.isSingleEntry ? res.rows[0]?.message ?? '' : '';
// //         Swal.fire(title, `${res.message} ${detail}`, res.failed ? 'error' : res.success ? 'success' : 'info');
// //       },
// //       error: (e) => {
// //         this.busy = false;
// //         this.showError(e);
// //       },
// //     });
// //   }

// //   private showError(e: HttpErrorResponse): void {
// //     Swal.fire('Failed', e.error?.message ?? 'Server could not be reached.', 'error');
// //   }
// // }
