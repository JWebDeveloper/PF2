// import { HttpErrorResponse } from '@angular/common/http';
// import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
// import { FormBuilder, Validators } from '@angular/forms';
// import { Router } from '@angular/router';
// import { CookieService } from 'ngx-cookie-service';
// import { Subject, takeUntil } from 'rxjs';
// import Swal from 'sweetalert2';
// import * as XLSX from 'xlsx';

// import { parseRows, repeatedRows, rowError } from './excel-parser';
// import { CifInstrument, PreviewRow, RowResult, SaveResponse } from './offline-cif-payment.models';
// import { OfflineCifPaymentService } from './offline-cif-payment.service';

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
//   busy = false;
//   filterText = '';
//   readonly rowError = rowError;

//   proof: File | null = null;
//   proofError = '';
//   readonly today = new Date().toLocaleDateString('en-CA'); // yyyy-MM-dd, local time

//   readonly form = this.fb.nonNullable.group({
//     bookingId: ['', [Validators.required, Validators.maxLength(200)]],
//     instrumentId: ['', Validators.required],
//     noOfSamples: [null as number | null, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
//     amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
//     userEmailId: ['', [Validators.required, Validators.email, Validators.maxLength(50)]],
//     university: ['', Validators.required],
//     userType: ['' as '' | 'Internal' | 'External', Validators.required],
//     paymentDate: ['', Validators.required],
//     remarks: ['', [Validators.required, Validators.maxLength(150)]],
//   });

//   constructor(
//     private readonly cookieService: CookieService,
//     private readonly router: Router,
//     private readonly api: OfflineCifPaymentService,
//     private readonly fb: FormBuilder,
//   ) {}

//   get selected(): PreviewRow[] {
//     return this.rows.filter((r) => r.selected);
//   }

//   get total(): number {
//     return this.selected.reduce((sum, r) => sum + r.amount, 0);
//   }

//   get repeated(): Set<number> {
//     return repeatedRows(this.rows);
//   }

//   get filteredRows(): PreviewRow[] {
//     const q = this.filterText.trim().toLowerCase();
//     if (!q) return this.rows;
//     return this.rows.filter((r) =>
//       [
//         r.rowNo,
//         r.month,
//         r.bookingId,
//         r.instrumentName,
//         r.amount,
//         r.transactionNo,
//         r.candidateName,
//         r.university,
//         r.userType,
//         r.paidStatus,
//         r.userEmailId,
//       ].some((v) => String(v ?? '').toLowerCase().includes(q)),
//     );
//   }

//   get allSelected(): boolean {
//     const valid = this.filteredRows.filter((r) => !rowError(r));
//     return valid.length > 0 && valid.every((r) => r.selected);
//   }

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
//   async onExcel(event: Event): Promise<void> {
//     const input = event.target as HTMLInputElement;
//     const file = input.files?.[0];
//     input.value = ''; // allows choosing the same file again
//     if (!file) return;

//     try {
//       if (!this.instruments.length) throw new Error('Instrument list is not loaded yet.');
//       const book = XLSX.read(await file.arrayBuffer());
//       const name = book.SheetNames.find((n) => n.trim().toLowerCase() === 'sheet2')
//         ?? (book.SheetNames.length === 1 ? book.SheetNames[0] : undefined);
//       if (!name) throw new Error('The workbook has no "Sheet2".');

//       const data = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name], {
//         header: 1, raw: true, defval: null,
//       });
//       this.results = new Map();
//       this.filterText = '';
//       this.rows = parseRows(data, this.instruments);
//     } catch (e) {
//       this.rows = [];
//       Swal.fire('Cannot read file', (e as Error).message, 'error');
//     }
//   }

//   patchRow(rowNo: number, change: Partial<PreviewRow>): void {
//     this.rows = this.rows.map((r) => {
//       if (r.rowNo !== rowNo) return r;
//       const next = { ...r, ...change };
//       if (rowError(next)) next.selected = false;
//       else if (rowError(r)) next.selected = true; // just fixed
//       return next;
//     });
//   }

//   toggleAll(checked: boolean): void {
//     const visible = new Set(this.filteredRows.map((r) => r.rowNo));
//     this.rows = this.rows.map((r) =>
//       visible.has(r.rowNo) ? { ...r, selected: checked && !rowError(r) } : r,
//     );
//   }

//   async submitUpload(): Promise<void> {
//     const chosen = this.selected;
//     if (!chosen.length || this.busy) return;

//     const confirm = await Swal.fire({
//       title: `Submit ${chosen.length} record(s)?`,
//       text: `Total amount: ${this.total}`,
//       icon: 'question',
//       showCancelButton: true,
//       confirmButtonText: 'Submit',
//     });
//     if (!confirm.isConfirmed) return;

//     this.send({
//       updateExistingUnpaid: this.updateUnpaid,
//       isSingleEntry: false,
//       rows: chosen.map(({ month, instrumentName, paidStatus, selected, ...row }) => ({
//         ...row,
//         remarks: row.transactionNo ? `Txn: ${row.transactionNo}` : null,
//       })),
//     }, undefined, (res) => {
//       this.results = new Map(res.rows.map((r) => [r.rowNo, r]));
//       // Keep only failed rows ticked, ready to correct and resubmit.
//       const failed = new Set(res.rows.filter((r) => r.paymentAction === 'Failed').map((r) => r.rowNo));
//       this.rows = this.rows.map((r) => ({ ...r, selected: failed.has(r.rowNo) }));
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

//   invalid(name: keyof typeof this.form.controls): boolean {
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
