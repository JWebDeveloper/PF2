import Swal from 'sweetalert2';
import swal from 'sweetalert2';
import { ChangeDetectorRef, Component, ElementRef, Inject, OnInit, ViewChild } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DOCUMENT } from '@angular/common';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { CookieService } from 'ngx-cookie-service';
import { catchError, finalize, of, tap } from 'rxjs';

import { LpuCIFWebService } from 'src/app/_services/lpu-cifweb.service';
import { LpuCIFWebServiceNewService } from 'src/app/_services/lpu-cifweb-new-way.service';
import { LoginSessionService } from 'src/app/_services/login-session.service';
import { BookingRecord, InstrumentOption, OfflinePaymentModel } from './offline-payment.model';

const MIN_LOADING_TIME = 1500;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_PROOF_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'];
const ALLOWED_PROOF_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

@Component({
  selector: 'app-offline-payment-portal',
  templateUrl: './offline-payment-portal.component.html',
  styleUrls: ['./offline-payment-portal.component.css']
})
export class OfflinePaymentPortalComponent implements OnInit {
  @ViewChild('proofFileInput') proofFileInput?: ElementRef<HTMLInputElement>;

  // --- Auth & User State (copied from EventsCrud) ---
  isLoginFailed: boolean = false;
  UserRole: any;
  UserId: any;
  supervisorName: any;
  departmentName: any;
  candidateName: any;
  user_Email: any;

  // --- Form & UI State ---
  offlinePaymentForm!: FormGroup;
  isLoading: boolean = false;
  isFormSubmitted: boolean = false;
  isEditMode: boolean = false;

  // --- Reference Data for Validation ---
  bookingRecords: BookingRecord[] = [];
  bookingsLoaded: boolean = false;
  bookingsLoadError: boolean = false;
  matchedBooking: BookingRecord | null = null;

  instruments: InstrumentOption[] = [];
  instrumentsLoaded: boolean = false;
  institutionSuggestions: string[] = [];

  // --- Offline Payments CRUD Storage ---
  offlinePayments: OfflinePaymentModel[] = [];
  currentRecordId: number | null = null;
  currentProofUrl: string | null = null;

  // --- File Upload State (Base64 approach from EventsCrud) ---
  PaymentProofData: string | null = null;
  PaymentProofFileName: string | null = null;
  fileFormatError: string | null = null;

  // --- Search & Pagination (copied from EventsCrud) ---
  searchTerm: string = '';
  pageSize: number = 5;
  currentPage: number = 1;
  totalItems: number = 0;
  totalPages: number = 0;
  paginatedPaymentsData: OfflinePaymentModel[] = [];

  ServerUrl: string = 'https://files.lpu.in/umsweb/CIFDocuments/';
  readonly MAX_FILE_SIZE_BYTES_MB = MAX_FILE_SIZE_BYTES / (1024 * 1024);
  readonly todayDate: string = this.getLocalTodayDateString();

  constructor(
    private cifService: LpuCIFWebService,
    private cifNewService: LpuCIFWebServiceNewService,
    private fb: FormBuilder,
    private cdRef: ChangeDetectorRef,
    @Inject(DOCUMENT) document: Document,
    private modalService: NgbModal,
    private authSession: LoginSessionService,
    private router: Router,
    private route: ActivatedRoute,
    private cookieService: CookieService
  ) {}

  ngOnInit(): void {
    this.SetupPage();
  }

  SetupPage(): void {
    const getCookieData = this.cookieService.get('authData');

    if (getCookieData) {
      const retrievedCookies = JSON.parse(getCookieData);
      this.UserRole = retrievedCookies.userRole?.length > 0 ? retrievedCookies.userRole : 'Internal User';
      this.user_Email = retrievedCookies.EmailId;
      this.supervisorName = retrievedCookies.SupervisorName;
      this.departmentName = retrievedCookies.DepartmentName;
      this.candidateName = retrievedCookies.CandidateName;
    } else {
      swal.fire({ title: 'Login Failed', icon: 'warning' });
      this.router.navigate(['Home']);
      return;
    }

    this.initForm();
    this.loadBookingRecords();
    this.loadInstruments();
    this.loadOfflinePayments();
  }

  private getLocalTodayDateString(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  // --- Form Initialization & Custom Validators ---

  private initForm(): void {
    this.offlinePaymentForm = this.fb.group({
      id: [null],
      bookingId: ['', [Validators.required, this.noWhitespaceValidator(), this.bookingExistsValidator()]],
      instrumentId: [null, [Validators.required, this.validInstrumentValidator()]],
      noOfSamples: ['', [Validators.required, this.positiveIntegerValidator()]],
      amount: ['', [Validators.required, this.validAmountValidator()]],
      candidateEmailId: ['', [Validators.required, Validators.email, this.strictEmailValidator()]],
      universityInstitution: ['', [Validators.required, this.noWhitespaceValidator()]],
      isInternalUser: ['', [Validators.required, this.yesNoValidator()]],
      paymentDate: ['', [Validators.required, this.notFutureDateValidator()]],
      remarks: ['', [Validators.required, this.noWhitespaceValidator(), Validators.maxLength(1500)]],
    });

    // Update matched booking preview whenever bookingId changes
    this.offlinePaymentForm.get('bookingId')?.valueChanges.subscribe((val) => {
      this.matchedBooking = this.findMatchingBooking(val);
    });
  }

  get f(): { [key: string]: AbstractControl } {
    return this.offlinePaymentForm.controls;
  }

  private noWhitespaceValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      if (control.value === null || control.value === undefined) return null;
      const str = String(control.value);
      if (str.length > 0 && str.trim().length === 0) {
        return { whitespace: true };
      }
      return null;
    };
  }

  private bookingExistsValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const raw = control.value;
      if (raw === null || raw === undefined || String(raw).trim() === '') {
        return null; // handled by required
      }
      if (!this.bookingsLoaded) {
        return null; // re-validated once bookings load
      }
      if (this.bookingsLoadError || this.bookingRecords.length === 0) {
        return { bookingNotFound: true };
      }
      const match = this.findMatchingBooking(raw);
      return match ? null : { bookingNotFound: true };
    };
  }

  private validInstrumentValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const val = control.value;
      if (val === null || val === undefined || val === '') {
        return null; // handled by required
      }
      if (!this.instrumentsLoaded) {
        return null;
      }
      const exists = this.instruments.some(
        (inst) => String(inst.instrumentId).trim().toLowerCase() === String(val).trim().toLowerCase()
      );
      return exists ? null : { invalidInstrument: true };
    };
  }

  private positiveIntegerValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const val = control.value;
      if (val === null || val === undefined || val === '') {
        return null;
      }
      const strVal = String(val).trim();
      if (!/^[1-9]\d*$/.test(strVal)) {
        return { positiveInteger: true };
      }
      return null;
    };
  }

  private validAmountValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const val = control.value;
      if (val === null || val === undefined || val === '') {
        return null;
      }
      const strVal = String(val).trim();
      if (!/^\d+(\.\d{1,2})?$/.test(strVal)) {
        return { invalidAmountFormat: true };
      }
      const num = Number(strVal);
      if (isNaN(num) || num <= 0) {
        return { amountMustBePositive: true };
      }
      return null;
    };
  }

  private strictEmailValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const val = control.value;
      if (!val || String(val).trim() === '') return null;
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
      return emailRegex.test(String(val).trim()) ? null : { invalidEmailFormat: true };
    };
  }

  private yesNoValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const val = control.value;
      if (!val) return null;
      return val === 'Yes' || val === 'No' ? null : { invalidUserType: true };
    };
  }

  private notFutureDateValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const val = control.value;
      if (!val) return null;
      const strVal = String(val).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(strVal)) {
        return { invalidDate: true };
      }
      const [y, m, d] = strVal.split('-').map(Number);
      const parsed = new Date(y, m - 1, d);
      if (
        parsed.getFullYear() !== y ||
        parsed.getMonth() !== m - 1 ||
        parsed.getDate() !== d
      ) {
        return { invalidDate: true };
      }
      if (strVal > this.todayDate) {
        return { futureDate: true };
      }
      return null;
    };
  }

  private findMatchingBooking(bookingIdValue: any): BookingRecord | null {
    if (!bookingIdValue) return null;
    const target = String(bookingIdValue).trim().toLowerCase();
    return (
      this.bookingRecords.find((b) => {
        const id1 = b.newBookingId !== undefined && b.newBookingId !== null ? String(b.newBookingId).trim().toLowerCase() : '';
        const id2 = b.bookingId !== undefined && b.bookingId !== null ? String(b.bookingId).trim().toLowerCase() : '';
        return (id1 !== '' && id1 === target) || (id2 !== '' && id2 === target);
      }) || null
    );
  }

  // --- Data Loading ---

  loadBookingRecords(): void {
    this.bookingsLoaded = false;
    this.bookingsLoadError = false;
    this.cifService.GetAllBookingTests().subscribe({
      next: (response: any) => {
        this.bookingRecords = Array.isArray(response?.item1) ? response.item1 : [];
        this.bookingsLoaded = true;

        // Collect unique institution suggestions from booking records
        const orgSet = new Set<string>();
        this.bookingRecords.forEach((b) => {
          const org = b.organisationName?.trim();
          if (org && org.toLowerCase() !== 'null') {
            orgSet.add(org);
          }
        });
        this.institutionSuggestions = Array.from(orgSet).sort();

        const bookingCtrl = this.offlinePaymentForm.get('bookingId');
        bookingCtrl?.updateValueAndValidity({ emitEvent: false });
        this.matchedBooking = this.findMatchingBooking(bookingCtrl?.value);
      },
      error: (err) => {
        console.error('Failed to load CIF booking records:', err);
        this.bookingRecords = [];
        this.bookingsLoaded = true;
        this.bookingsLoadError = true;
        this.offlinePaymentForm.get('bookingId')?.updateValueAndValidity({ emitEvent: false });
      }
    });
  }

  loadInstruments(): void {
    this.instrumentsLoaded = false;
    this.cifNewService.GetAllInstruments().subscribe({
      next: (response: any) => {
        const rawList = Array.isArray(response?.item1) ? response.item1 : [];
        this.instruments = rawList.map((inst: any) => ({
          instrumentId: inst.instrumentId,
          instrumentName: inst.instrumentName || 'Unnamed Instrument',
          displayLabel: `${inst.instrumentName || 'Instrument'} (ID: ${inst.instrumentId})`
        }));
        this.instrumentsLoaded = true;
        this.offlinePaymentForm.get('instrumentId')?.updateValueAndValidity({ emitEvent: false });
      },
      error: (err) => {
        console.error('Failed to load CIF instruments:', err);
        this.instruments = [];
        this.instrumentsLoaded = true;
        this.offlinePaymentForm.get('instrumentId')?.updateValueAndValidity({ emitEvent: false });
      }
    });
  }

  loadOfflinePayments(): void {
    this.isLoading = true;
    const startTime = Date.now();
    this.offlinePayments = [];

    const formData = new FormData();
    formData.append('Action', 'View');

    this.cifService.OfflinePaymentCrudOperation(formData, 'View').pipe(
      tap((response: any) => {
        if (response?.item1?.length > 0) {
          this.offlinePayments = response.item1 as OfflinePaymentModel[];
        } else {
          this.offlinePayments = [];
        }
        this.filterAndPaginate();
      }),
      catchError(() => {
        this.offlinePayments = [];
        this.filterAndPaginate();
        return of(null);
      }),
      finalize(() => {
        const elapsed = Date.now() - startTime;
        const remaining = Math.max(MIN_LOADING_TIME - elapsed, 0);
        setTimeout(() => (this.isLoading = false), remaining);
      })
    ).subscribe();
  }

  // --- Booking Helper: Auto-fill from matched booking if admin clicks button ---

  autoFillFromBooking(): void {
    if (!this.matchedBooking) return;
    const b = this.matchedBooking;

    const patch: any = {};
    if (b.instrumentId !== undefined && b.instrumentId !== null) {
      patch.instrumentId = b.instrumentId;
    }
    if (b.noOfSamples !== undefined && b.noOfSamples !== null && Number(b.noOfSamples) >= 1) {
      patch.noOfSamples = Number(b.noOfSamples);
    }
    if (b.totalCharges !== undefined && b.totalCharges !== null && Number(b.totalCharges) > 0) {
      patch.amount = Number(b.totalCharges).toFixed(2);
    }
    if (b.userEmailId && String(b.userEmailId).trim() !== '' && String(b.userEmailId).toLowerCase() !== 'null') {
      patch.candidateEmailId = String(b.userEmailId).trim();
    }
    if (b.organisationName && String(b.organisationName).trim() !== '' && String(b.organisationName).toLowerCase() !== 'null') {
      patch.universityInstitution = String(b.organisationName).trim();
    }
    if (b.userRole) {
      const roleLower = String(b.userRole).toLowerCase();
      if (roleLower.includes('internal')) {
        patch.isInternalUser = 'Yes';
      } else if (roleLower.includes('external')) {
        patch.isInternalUser = 'No';
      }
    }

    this.offlinePaymentForm.patchValue(patch);
  }

  // --- CRUD Operations ---

  resetForm(): void {
    this.offlinePaymentForm.reset({
      id: null,
      bookingId: '',
      instrumentId: null,
      noOfSamples: '',
      amount: '',
      candidateEmailId: '',
      universityInstitution: '',
      isInternalUser: '',
      paymentDate: '',
      remarks: ''
    });

    this.isEditMode = false;
    this.currentRecordId = null;
    this.currentProofUrl = null;
    this.PaymentProofData = null;
    this.PaymentProofFileName = null;
    this.fileFormatError = null;
    this.matchedBooking = null;
    this.isFormSubmitted = false;
    this.isLoading = false;

    if (this.proofFileInput?.nativeElement) {
      this.proofFileInput.nativeElement.value = '';
    }
  }

  onEdit(record: OfflinePaymentModel): void {
    this.isEditMode = true;
    this.currentRecordId = record.offlinePaymentId ?? record.id ?? null;
    this.currentProofUrl = record.paymentProofUrl || null;
    this.PaymentProofData = null;
    this.PaymentProofFileName = null;
    this.fileFormatError = null;

    let formattedDate = record.paymentDate || '';
    if (formattedDate.includes('T')) {
      formattedDate = formattedDate.split('T')[0];
    }

    this.offlinePaymentForm.patchValue({
      id: this.currentRecordId,
      bookingId: record.bookingId,
      instrumentId: record.instrumentId,
      noOfSamples: record.noOfSamples,
      amount: record.amount,
      candidateEmailId: record.candidateEmailId,
      universityInstitution: record.universityInstitution,
      isInternalUser: record.isInternalUser,
      paymentDate: formattedDate,
      remarks: record.remarks
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  onDelete(record: OfflinePaymentModel): void {
    const recordId = record.offlinePaymentId ?? record.id;
    Swal.fire({
      title: 'Are you sure?',
      text: `Delete offline payment for Booking ID: ${record.bookingId}? This action cannot be undone.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!'
    }).then((result) => {
      if (result.isConfirmed) {
        this.isLoading = true;
        const deleteFormData = new FormData();
        deleteFormData.append('Action', 'Delete');
        if (recordId !== undefined && recordId !== null) {
          deleteFormData.append('OfflinePaymentId', recordId.toString());
        }
        deleteFormData.append('BookingId', record.bookingId.toString());

        this.cifService.OfflinePaymentCrudOperation(deleteFormData, 'Delete').pipe(
          tap(() => {
            Swal.fire('Deleted!', 'The offline payment record has been removed.', 'success');
          }),
          catchError((err) => {
            console.error('Deletion failed:', err);
            Swal.fire('Failed!', 'Deletion failed due to an error.', 'error');
            return of(null);
          }),
          finalize(() => {
            this.loadOfflinePayments();
          })
        ).subscribe();
      }
    });
  }

  onSubmit(): void {
    this.isFormSubmitted = true;

    if (this.offlinePaymentForm.invalid) {
      this.offlinePaymentForm.markAllAsTouched();
      Swal.fire({
        title: 'Validation Error',
        text: 'Please correct the highlighted fields before submitting.',
        icon: 'warning'
      });
      return;
    }

    if (this.fileFormatError) {
      Swal.fire({
        title: 'Invalid Payment Proof',
        text: this.fileFormatError,
        icon: 'warning'
      });
      return;
    }

    if (!this.PaymentProofData && !this.isEditMode) {
      Swal.fire({
        title: 'Validation Error',
        text: 'Please upload the Payment Proof (PDF, JPG, JPEG, or PNG).',
        icon: 'warning'
      });
      return;
    }

    this.isLoading = true;

    if (this.isEditMode) {
      this.updateOfflinePayment();
    } else {
      this.addOfflinePayment();
    }
  }

  private addOfflinePayment(): void {
    const formData = this.prepareFormData('Insert');

    this.cifService.OfflinePaymentCrudOperation(formData, 'Insert').pipe(
      tap((data: any) => {
        const returnCode = data?.item1?.[0]?.['returnData'] ?? data?.item1?.[0]?.['returnId'];
        if (returnCode > 0 || data?.success) {
          Swal.fire({
            title: 'Success',
            text: 'Offline payment recorded successfully.',
            icon: 'success'
          });
          this.resetForm();
          this.loadOfflinePayments();
        } else {
          Swal.fire({
            title: 'Submission Failed',
            text: data?.message || 'Unable to save offline payment record.',
            icon: 'error'
          });
        }
      }),
      catchError((error) => {
        console.error('API Error:', error);
        Swal.fire({
          title: 'Error Occurred',
          text: 'Unable to complete the request. Please try again.',
          icon: 'error'
        });
        return of(null);
      }),
      finalize(() => {
        this.isLoading = false;
      })
    ).subscribe();
  }

  private updateOfflinePayment(): void {
    const formData = this.prepareFormData('Update');

    this.cifService.OfflinePaymentCrudOperation(formData, 'Update').pipe(
      tap((data: any) => {
        const returnCode = data?.item1?.[0]?.['returnData'] ?? data?.item1?.[0]?.['returnId'];
        if (returnCode > 0 || data?.success) {
          Swal.fire({
            title: 'Success',
            text: `Offline payment record updated successfully.`,
            icon: 'success'
          });
          this.resetForm();
          this.loadOfflinePayments();
        } else {
          Swal.fire({
            title: 'Update Failed',
            text: data?.message || 'Unable to update offline payment record.',
            icon: 'error'
          });
        }
      }),
      catchError((error) => {
        console.error('Update Error:', error);
        Swal.fire({
          title: 'Error',
          text: 'Failed to update offline payment record.',
          icon: 'error'
        });
        return of(null);
      }),
      finalize(() => {
        this.isLoading = false;
      })
    ).subscribe();
  }

  private prepareFormData(action: 'Insert' | 'Update'): FormData {
    const formValue = this.offlinePaymentForm.getRawValue();
    const formData = new FormData();

    const selectedInstrument = this.instruments.find(
      (i) => String(i.instrumentId) === String(formValue.instrumentId)
    );

    formData.append('Action', action);
    if (this.currentRecordId !== null && this.currentRecordId !== undefined) {
      formData.append('OfflinePaymentId', this.currentRecordId.toString());
    }

    formData.append('BookingId', String(formValue.bookingId).trim());
    formData.append('InstrumentId', String(formValue.instrumentId));
    formData.append('InstrumentName', selectedInstrument?.instrumentName || '');
    formData.append('NoOfSamples', String(formValue.noOfSamples));
    formData.append('Amount', Number(formValue.amount).toFixed(2));
    formData.append('CandidateEmailId', String(formValue.candidateEmailId).trim());
    formData.append('UniversityInstitution', String(formValue.universityInstitution).trim());
    formData.append('IsInternalUser', formValue.isInternalUser);
    formData.append('PaymentDate', formValue.paymentDate);
    formData.append('Remarks', String(formValue.remarks).trim());

    if (this.PaymentProofData && this.PaymentProofFileName) {
      formData.append('PaymentProofUrl', this.PaymentProofFileName);
      formData.append('PaymentProofData', this.PaymentProofData);
    } else {
      formData.append('PaymentProofUrl', '');
      formData.append('PaymentProofData', '');
    }

    formData.append('LoginName', this.user_Email || '');
    return formData;
  }

  // --- File Handling ---

  private readFileAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        resolve((reader.result as string).split(',')[1]);
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(file);
    });
  }

  async onFileSelectedPaymentProof(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement;
    const file: File | null = (target.files as FileList)[0] || null;
    this.PaymentProofData = null;
    this.PaymentProofFileName = null;
    this.fileFormatError = null;

    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    const isValidExtension = ALLOWED_PROOF_EXTENSIONS.includes(extension);
    const isValidMime = !file.type || ALLOWED_PROOF_MIME_TYPES.includes(file.type);

    if (!isValidExtension || !isValidMime) {
      this.fileFormatError = 'Only PDF, JPG, JPEG, and PNG formats are accepted.';
      await Swal.fire({
        title: 'Invalid File Format',
        text: this.fileFormatError,
        icon: 'warning'
      });
      target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      this.fileFormatError = `File size exceeds ${this.MAX_FILE_SIZE_BYTES_MB}MB.`;
      await Swal.fire({
        title: 'Invalid File Size',
        text: this.fileFormatError,
        icon: 'warning'
      });
      target.value = '';
      return;
    }

    try {
      this.PaymentProofData = await this.readFileAsBase64(file);
      this.PaymentProofFileName = file.name;
    } catch {
      await Swal.fire({
        title: 'File Read Error',
        text: 'Could not process the selected file.',
        icon: 'error'
      });
      target.value = '';
    }
  }

  onViewFile(filePath: string | null | undefined): void {
    if (filePath) {
      this.cifService.downloadCifDocument(filePath, this.ServerUrl);
    } else {
      Swal.fire({
        title: 'No File',
        text: 'No payment proof file available for this record.',
        icon: 'info'
      });
    }
  }

  // --- Search & Pagination (copied from EventsCrud) ---

  private filterAndPaginate(): void {
    let filteredData = this.offlinePayments;
    const term = this.searchTerm.toLowerCase().trim();

    if (term) {
      filteredData = filteredData.filter(
        (item) =>
          (item.bookingId || '').toLowerCase().includes(term) ||
          (item.instrumentName || '').toLowerCase().includes(term) ||
          (item.candidateEmailId || '').toLowerCase().includes(term) ||
          (item.universityInstitution || '').toLowerCase().includes(term) ||
          (item.remarks || '').toLowerCase().includes(term)
      );
    }

    this.totalItems = filteredData.length;
    this.totalPages = Math.ceil(this.totalItems / this.pageSize);

    if (this.currentPage > this.totalPages && this.totalPages > 0) {
      this.currentPage = this.totalPages;
    } else if (this.currentPage === 0 && this.totalPages > 0) {
      this.currentPage = 1;
    } else if (this.totalPages === 0) {
      this.currentPage = 1;
    }

    const startIndex = (this.currentPage - 1) * this.pageSize;
    this.paginatedPaymentsData = filteredData.slice(startIndex, startIndex + this.pageSize);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.filterAndPaginate();
    }
  }

  onSearchChange(): void {
    this.currentPage = 1;
    this.filterAndPaginate();
  }
}

