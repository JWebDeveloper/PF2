import { FormBuilder } from '@angular/forms';
import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  Inject,
  OnInit,
  TemplateRef,
  ViewChild,
} from '@angular/core';
import { CookieService } from 'ngx-cookie-service';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { Router, ActivatedRoute } from '@angular/router';
import { AuthService } from 'src/app/_services/auth.service';
import { StorageService } from 'src/app/_services/storage.service';
import * as XLSX from 'xlsx';
import swal from 'sweetalert2';
import { LpuCIFWebService } from 'src/app/_services/lpu-cifweb.service';
import Swal from 'sweetalert2';
import { LoginSessionService } from 'src/app/_services/login-session.service';
import { ColumnMode } from '@swimlane/ngx-datatable';
import { MatTableDataSource } from '@angular/material/table';
import { NgSelectComponent } from '@ng-select/ng-select';
import { DOCUMENT, Location, DatePipe } from '@angular/common';
import { forkJoin } from 'rxjs';

@Component({
  standalone: false,
  selector: 'app-view-bookings-with-rupload-excelsheet',
  templateUrl: './view-bookings-with-rupload-excelsheet.component.html',
  styleUrls: ['./view-bookings-with-rupload-excelsheet.component.scss'],
  providers: [DatePipe],
})
export class ViewBookingsWithRuploadExcelsheetComponent implements OnInit {
  private readonly cifAssetsBasePath = 'assets/cif/';
  private localSampleSheets = new Map<string, Blob>();
  private cifDirectoryHandle: any = null;

  isReuploadAllowed(date: any): boolean {
    if (!date) {
      return false;
    }

    let bookingDate: Date;

    // Handle MM/dd/yyyy HH:mm:ss format
    if (typeof date === 'string' && date.includes('/')) {
      const datePart = date.split(' ')[0];
      const parts = datePart.split('/');

      if (parts.length !== 3) return false;

      const month = Number(parts[0]);
      const day = Number(parts[1]);
      const year = Number(parts[2]);

      bookingDate = new Date(year, month - 1, day);
    } else {
      bookingDate = new Date(date);
    }

    if (isNaN(bookingDate.getTime())) {
      return false;
    }

    // Cutoff date: 18 September 2026
    const cutoffDate = new Date(2026, 8, 18);

    return bookingDate > cutoffDate;
  }

  @ViewChild('ReuploadSampleSheetModal')
  ReuploadSampleSheetModal: TemplateRef<any>;

  sampleSheetFileChosen = false;
  sampleSheetFileName = '';
  sampleSheetBase64: string | null = null;
  sampleSheetFile: File | null = null;

  openReuploadSampleModal(booking: any): void {
    this.BookingCase = booking;
    this.sampleSheetFileChosen = false;
    this.sampleSheetFileName = '';
    this.sampleSheetBase64 = null;
    this.sampleSheetFile = null;
    this.modalService
      .open(this.ReuploadSampleSheetModal, { size: 'lg', centered: true })
      .result.then(
        (result: string) => console.log('Modal closed:', result),
        () => {},
      );
  }

  async uploadNewSampleSheet(modal: any): Promise<void> {
    if (
      !this.BookingCase ||
      !this.sampleSheetFileChosen ||
      !this.sampleSheetBase64 ||
      !this.sampleSheetFile
    ) {
      Swal.fire({
        title: 'No file selected',
        text: 'Please select an Excel file to upload.',
        icon: 'warning',
      });
      return;
    }

    const bookingId =
      this.BookingCase.id ??
      this.BookingCase.bookingId ??
      this.BookingCase.BookingId;
    if (!bookingId) {
      Swal.fire({
        title: 'Missing Booking ID',
        text: 'Unable to determine the Booking ID for this record.',
        icon: 'error',
      });
      return;
    }

    const instrumentId =
      this.BookingCase.instrumentId ??
      this.BookingCase.InstrumentId ??
      this.BookingCase.instrument ??
      '';

    const targetFileName = `${bookingId}_${this.sampleSheetFileName}`;
    this.loadingIndicator = true;

    let copiedToFolder = false;
    try {
      copiedToFolder = await this.copyFileToCifFolder(
        targetFileName,
        this.sampleSheetFile,
      );
      this.localSampleSheets.set(targetFileName, this.sampleSheetFile);
    } catch (err: any) {
      this.loadingIndicator = false;
      if (err?.name === 'AbortError') {
        Swal.fire({
          title: 'Cancelled',
          text: 'Folder selection was cancelled. Please select the src/assets/cif folder to copy the file.',
          icon: 'info',
        });
        return;
      }

      Swal.fire({
        title: 'Copy Failed',
        text: err?.message || 'Failed to copy Excel sample sheet to cif folder.',
        icon: 'error',
      });
      return;
    }

    const formData = new FormData();
    formData.append('BookingId', bookingId.toString());
    formData.append('InstrumentId', instrumentId.toString());
    formData.append('FilePath', targetFileName);
    formData.append('File', this.sampleSheetBase64);
    formData.append(
      'UpdatedBy',
      this.UserId || this.user_Email || this.userEmail || '',
    );

    this.CIFwebService.ReuploadBookingSampleSheet(formData).subscribe({
      next: (data: any) => {
        this.loadingIndicator = false;
        const msg = data?.item1?.[0]?.msg || '';
        const returnId = data?.item1?.[0]?.returnId;

        if (
          returnId === 1 ||
          msg.toLowerCase() === 'success' ||
          msg.toLowerCase() === 'ok'
        ) {
          this.BookingCase.fileName = targetFileName;
          Swal.fire({
            title: 'Uploaded Successfully!',
            text: copiedToFolder
              ? `Excel sample sheet "${targetFileName}" has been copied to the cif folder and saved in database.`
              : `Excel sample sheet "${targetFileName}" has been saved in database.`,
            icon: 'success',
          }).then(() => {
            modal.close('uploaded');
            this.LoadPageDetails();
          });
        } else {
          Swal.fire({
            title: 'Upload Failed',
            text:
              msg || 'Failed to upload Excel sample sheet. Please try again.',
            icon: 'error',
          });
        }
      },
      error: (err: any) => {
        this.loadingIndicator = false;
        const errorMsg =
          err?.error?.message ||
          err?.error ||
          err?.message ||
          'Failed to upload Excel sample sheet.';
        Swal.fire({
          title: 'Error',
          text:
            typeof errorMsg === 'string'
              ? errorMsg
              : 'Failed to upload Excel sample sheet.',
          icon: 'error',
        });
      },
    });
  }

  private async copyFileToCifFolder(
    fileName: string,
    file: File,
  ): Promise<boolean> {
    const showDirectoryPicker = (window as any).showDirectoryPicker;
    if (typeof showDirectoryPicker !== 'function') {
      return false;
    }

    if (!this.cifDirectoryHandle) {
      this.cifDirectoryHandle = await showDirectoryPicker({
        mode: 'readwrite',
        id: 'cif-assets-folder',
      });
    }

    const permission = await this.cifDirectoryHandle.requestPermission({
      mode: 'readwrite',
    });
    if (permission !== 'granted') {
      return false;
    }

    const fileHandle = await this.cifDirectoryHandle.getFileHandle(fileName, {
      create: true,
    });
    const writable = await fileHandle.createWritable();
    await writable.write(file);
    await writable.close();
    return true;
  }

  onSampleSheetSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    const file: File | null = target.files?.[0] || null;
    this.sampleSheetFileChosen = false;
    this.sampleSheetFileName = '';
    this.sampleSheetBase64 = null;
    this.sampleSheetFile = null;

    if (!file) {
      return;
    }

    const validExtensions = /\.(xls|xlsx)$/i;
    if (!validExtensions.test(file.name)) {
      Swal.fire({
        title: 'Invalid File Type',
        text: 'Please select a valid Excel file (.xls or .xlsx).',
        icon: 'warning',
      });
      target.value = '';
      return;
    }

    if (file.size > 5148576) {
      Swal.fire({
        title: 'File size exceeds 5 MB',
        text: 'Please upload a smaller file.',
        icon: 'warning',
      });
      target.value = '';
      return;
    }

    const fileNameRegex = /^[a-zA-Z0-9._-]+$/;
    const safeFileName = fileNameRegex.test(file.name)
      ? file.name
      : file.name.replace(/[^a-zA-Z0-9._-]/g, '_');

    this.sampleSheetFile = file;

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64Data = result.split(',')[1] || '';
      this.sampleSheetBase64 = base64Data;
      this.sampleSheetFileName = safeFileName;
      this.sampleSheetFileChosen = !!base64Data;
    };
  }

  @ViewChild('ngSelectComponent') ngSelectComponent: NgSelectComponent;
  @ViewChild('ngSelectComponentStream')
  ngSelectComponentStream: NgSelectComponent;
  @ViewChild('verticalCenteredModal') verticalCenteredModal: TemplateRef<any>;
  @ViewChild('viewDescModal') viewDescModal: TemplateRef<any>;
  @ViewChild('viewDescModal2') viewDescModal2: TemplateRef<any>;
  @ViewChild('ViewUpdateStatusModal') ViewUpdateStatusModal: TemplateRef<any>;
  @ViewChild('PaymentReceiptUploadModal')
  PaymentReceiptUploadModal: TemplateRef<any>;
  dataSource: MatTableDataSource<any>;

  TypeId: any = 'CIF';
  selectedId: number;
  ColumnMode = ColumnMode;
  columns: any;
  loadingIndicator = false;
  headHtmlData: any[] = [];
  p: any = 1;
  perPage: any = 2;
  @ViewChild('table') table: ElementRef;
  displayedColumns: string[] = [
    'instrumentName',
    'analysisType',
    'analysisCharges',
    'noOfSamples',
    'totalCharges',
    'remarks',
    'bookingRequestDate',
  ];
  BookingCase: any;
  BookingData: any[] = [];

  itemsPerPageOptions: number[] = [5, 10, 15, 20, 25];

  currentPage = 1;
  itemsPerPage = 2;
  tmpsBookingData: any[] = [];
  paymentresult: PaymentRequest[] = [];
  paymentData: any;
  InstrumentId: any;
  UserRole: any;
  UserId: any;
  MobileNo: any;
  departmentName: any;
  candidateName: any;
  supervisorName: any;
  serverUrl: any;
  ResponseUrl: any;

  uploadProofStatusData: any[] = [];
  filteredData: any[] = [];

  ReceiptRemarks = '';
  FileDataX: string | null = null;
  fileDataX: any;
  fileStatus: any;
  fileName: any;
  fileChosen: { [key: number]: boolean } = {};

  id: any;
  status: any;
  type: any;
  transactionNo: any;
  hashedValue: any;
  course: any;
  keyNote: any;

  constructor(
    private CIFwebService: LpuCIFWebService,
    private location: Location,
    private storageService: StorageService,
    private authService: AuthService,
    private datePipe: DatePipe,
    private fb: FormBuilder,
    private cdRef: ChangeDetectorRef,
    @Inject(DOCUMENT) document: Document,
    private modalService: NgbModal,
    private AuthSession: LoginSessionService,
    private router: Router,
    private route: ActivatedRoute,
    private cookieService: CookieService,
  ) {}

  user_Email: any;
  qrCodeUrl: string;
  sessionData: any[] = [];

  getSessionDetails() {
    this.sessionData = this.AuthSession.getSession();
    for (const session of this.sessionData) {
      this.user_Email = session[0]['userEmail'];
    }
  }

  userId: any;
  userEmail: any;

  ngOnInit(): void {
    this.LoadPageDetails();
  }

  LoadPageDetails() {
    this.serverUrl = this.cifAssetsBasePath;

    const GetCookieData = this.cookieService.get('InternalUserAuthData');
    if (GetCookieData) {
      const retrievedCookies = JSON.parse(GetCookieData);
      this.UserRole =
        retrievedCookies.userRole?.length > 0
          ? retrievedCookies.userRole
          : 'Internal User';
      this.user_Email =
        this.UserId =
        this.userEmail =
        this.userId =
          retrievedCookies.EmailId;
      this.MobileNo = retrievedCookies.MobileNo;
      this.supervisorName = retrievedCookies.SupervisorName;
      this.departmentName = retrievedCookies.DepartmentName;
      this.candidateName = retrievedCookies.CandidateName;
    }

    this.getParams();

    const baseUrl = `${window.location.origin}${window.location.pathname.split('/').slice(0, -1).join('/')}`;
    this.ResponseUrl = `${baseUrl}/View-Bookings-with-RuploadExcelsheet`;

    this.getBookingDetails();
    this.fetchAllSampleStatus();
    this.fetchPaymentProofDetailsForUser();
  }

  getParams(): void {
    this.route.queryParamMap.subscribe((params) => {
      this.id = params.get('id');
      this.status = params.get('status');
      this.type = params.get('type');
      this.transactionNo = params.get('transactionNo');
      this.hashedValue = params.get('hashedValue');
      this.course = params.get('Course');
      this.keyNote = params.get('KeyNote');
      const formData = new FormData();
      formData.append('Id', this.id);
      formData.append('Status', this.status);
      formData.append('Type', this.type);
      formData.append('TransactionNo', this.transactionNo);
      formData.append('Course', this.course);
      formData.append('KeyNote', this.keyNote);
      formData.append('HashedValue', this.hashedValue);

      var result;
      this.CIFwebService.GetDecodePaymentStatusDetails(formData).subscribe({
        next: (data) => {
          result = data;

          if (result?.status == 'failure') {
            Swal.fire({
              title: 'Payment Failed ',
              icon: 'error',
            });
          } else if (result?.status == 'success') {
            Swal.fire({
              title: 'Payment Made Successfully',
              icon: 'success',
            });
          }
        },
      });
    });
  }

  searchQuery: any = '';

  get filteredBookingData(): any[] {
    if (!this.searchQuery.trim()) {
      return this.BookingData;
    }
    const searchTerm = this.searchQuery.toLowerCase();
    return this.BookingData.filter(
      (booking: { instrumentName: string; analysisType: string }) =>
        booking.instrumentName.toLowerCase().includes(searchTerm) ||
        booking.analysisType.toLowerCase().includes(searchTerm),
    );
  }

  getBookingDetails() {
    this.loadingIndicator = true;
    const startTime = new Date().getTime();
    this.CIFwebService.GetUserAllBookingSlot(this.user_Email).subscribe({
      next: (response) => {
        if (response.item1 && response.item1.length > 0) {
          this.BookingData = response.item1;
          this.dataSource = response.item1;
          this.tmpsBookingData = response.item1;

          this.headHtmlData = this.tmpsBookingData[0];
          this.columns = Object.keys(this.tmpsBookingData[0]);
          this.columns = this.columns.filter(
            (item: any) =>
              item !== 'bookingRequestDate' &&
              item !== 'instrumentId' &&
              item !== 'id' &&
              item !== 'analysisId',
          );

          this.columns.push();
          this.loadingIndicator = false;
        } else {
          this.BookingData = [];
        }
        const elapsed = new Date().getTime() - startTime;
        const remainingDelay = Math.max(2500 - elapsed, 0);

        setTimeout(() => {
          this.loadingIndicator = false;
        }, remainingDelay);
      },
      error: (err) => {
        console.log(err);
      },
    });
  }

  getTotalPages() {
    return Math.ceil(this.tmpsBookingData.length / this.itemsPerPage);
  }

  getCurrentPageData() {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    return this.tmpsBookingData.slice(startIndex, endIndex);
  }

  nextPage() {
    if (this.currentPage < this.getTotalPages()) {
      this.currentPage++;
    }
  }

  prevPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
    }
  }

  onItemsPerPageChange(event: Event) {
    const select = event.target as HTMLSelectElement;
    this.itemsPerPage = Number(select.value);
    this.currentPage = 1;
  }

  exportToExcel(): void {
    const fileName = 'Booking_Details_report.xlsx';
    const exportedData = this.BookingData.map((item) => ({
      BookingId: item.bookingId,
      InstrumentName: item.instrumentName,
      AnalysisType: item.analysisType,
      AnalysisCharges: item.analysisCharges,
      Samples: item.noOfSamples,
      totalCharges: item.totalCharges,
      RequestDate: this.datePipe.transform(
        item.bookingRequestDate,
        'dd/MM/yyyy',
      ),
    }));

    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(exportedData);
    ws['!cols'] = [
      { wpx: 180 },
      { wpx: 180 },
      { wpx: 180 },
      { wpx: 180 },
      { wpx: 180 },
      { wpx: 200 },
      { wpx: 180 },
      { wpx: 180 },
      { wpx: 180 },
      { wpx: 180 },
    ];

    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const blobData = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([blobData], { type: 'application/octet-stream' }),
    );
    link.download = fileName;
    link.click();
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
  }

  openPaymentModal(a: any) {
    this.BookingCase = a;
    this.modalService
      .open(this.viewDescModal2, { size: 'xl' })
      .result.then(() => {
        console.log('Modal closed');
      })
      .catch(() => {});
  }

  VerifyData(BookingCase: any) {
    this.loadingIndicator = true;
    const startTime = new Date().getTime();
    const formData = new FormData();
    formData.append('BookingId', BookingCase.id);
    formData.append('InstrumentId', BookingCase.instrumentId);
    formData.append('CandidateName', this.candidateName);
    formData.append('Amount', BookingCase.totalCharges);
    formData.append('Type', this.TypeId);
    formData.append('UserEmailId', this.user_Email);
    formData.append('MobileNo', this.MobileNo);
    formData.append('FacultyCode', this.user_Email);
    formData.append('ResponseUrl', this.ResponseUrl);
    forkJoin({
      payment: this.CIFwebService.MakePaymentforTest(formData),
    }).subscribe({
      next: (results: any) => {
        this.paymentData = results;
        if (results) {
          const paymentUrlData = results.payment.item1[0].url;
          if (paymentUrlData && paymentUrlData.length > 0) {
            window.location.href = paymentUrlData;
          } else {
            Swal.fire({
              title: 'Error Occurred, Try Again Later',
              text: 'Payment URL not found!',
              icon: 'error',
            });
          }
        } else {
          Swal.fire({
            title: 'Error',
            text: 'No data received from the API!',
            icon: 'error',
          });
        }
        const elapsed = new Date().getTime() - startTime;
        const remainingDelay = Math.max(2500 - elapsed, 0);

        setTimeout(() => {
          this.loadingIndicator = false;
        }, remainingDelay);
      },
      error: (error: any) => {
        console.error('Error during API call: ', error);
        Swal.fire({
          title: 'Error',
          text: 'Payment Gateway Failed!',
          icon: 'error',
        });
      },
    });
  }

  openQRCodeScreen(url: string): Promise<any> {
    return Swal.fire({
      title: 'Scan the QR Code to Proceed with Payment',
      html: `<qrcode [qrdata]="this.qrCodeUrl" [width]="256" [errorCorrectionLevel]="'M'"></qrcode>`,
      showCancelButton: true,
      confirmButtonText: 'Proceed to Payment',
      cancelButtonText: 'Cancel',
    }).then((result) => {
      if (result.isConfirmed) {
        window.open(url);
      }
    });
  }

  search() {
    const query = this.searchQuery.toLowerCase();
    this.tmpsBookingData = this.BookingData.filter((item) => {
      return Object.values(item).some((val) =>
        String(val).toLowerCase().includes(query),
      );
    });
  }

  downloadFiles(fileName: string): void {
    const cleanFileName = fileName.split('/').pop() || fileName;
    const url = `${this.cifAssetsBasePath}${cleanFileName}`;
    window.open(url, '_blank');
  }

  async downloadFile(filePathOrName: string): Promise<void> {
    if (!filePathOrName) {
      swal.fire('Error', 'No request sheet file specified.', 'error');
      return;
    }

    const cleanFileName = filePathOrName.split('/').pop() || filePathOrName;
    const assetUrl = `${this.cifAssetsBasePath}${cleanFileName}`;

    swal.fire({
      title: 'Downloading...',
      didOpen: () => {
        swal.showLoading(null);
      },
    });

    try {
      let blob = this.localSampleSheets.get(cleanFileName);

      if (!blob) {
        const response = await fetch(assetUrl);
        if (!response.ok) {
          throw new Error(
            `File not found in ${this.cifAssetsBasePath} (${cleanFileName})`,
          );
        }
        blob = await response.blob();
      }

      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = cleanFileName;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);

      swal.close();
    } catch (err: any) {
      swal.close();
      swal.fire(
        'Error',
        err?.message || `Failed to download file from ${this.cifAssetsBasePath}`,
        'error',
      );
    }
  }

  ToGetSampleforId: any;
  ToGetSampleforInstrumentId: any;
  SampleStatusData: any;
  dataSourceSamples: any;

  GetStatus(Data: any) {
    this.ToGetSampleforId = Data['bookingId'];
    this.ToGetSampleforInstrumentId = Data['instrumentId'];

    this.SampleStatusData = this.dataSourceSamples.filter(
      (item: any) =>
        item.bookingId == this.ToGetSampleforId &&
        item.instrumentId == this.ToGetSampleforInstrumentId,
    );

    if (this.SampleStatusData?.length > 0) {
      this.modalService
        .open(this.ViewUpdateStatusModal, { size: 'sm' })
        .result.then(() => {
          console.log('Modal closed: ');
        })
        .catch(() => {});
    } else {
      this.SampleStatusData = [];
      swal.fire({
        title: 'No Data Found',
        text: 'No sample status data available for the selected booking and instrument.',
        icon: 'info',
      });
    }
  }

  fetchAllSampleStatus() {
    this.CIFwebService.GetAllSampleStatus().subscribe({
      next: (response) => {
        if (response.item1 && response.item1.length > 0) {
          this.SampleStatusData = response.item1;
          this.dataSourceSamples = response.item1;
        } else {
          this.SampleStatusData = [];
        }
      },
      error: (err) => {
        console.log(err);
      },
    });
  }

  private fetchPaymentProofDetailsForUser(): void {
    this.CIFwebService.GetBookingPaymentProofDetails(this.userId).subscribe({
      next: (response: any) => {
        this.handleApiResponse(response);
      },
      error: (error) => {
        console.error('Error fetching payment proof details:', error);
      },
    });
  }

  private handleApiResponse(response: any): void {
    if (response.item1 && response.item1.length > 0) {
      this.uploadProofStatusData = response.item1;
      this.filteredData = [...this.uploadProofStatusData];
    } else {
      this.uploadProofStatusData = [];
      this.filteredData = [];
    }
  }

  hasProofUploaded(bookingId: any): boolean {
    return this.uploadProofStatusData.some(
      (proof: any) => String(proof.bookingId) === String(bookingId),
    );
  }

  openReceiptUploadModal(booking: any): void {
    this.BookingCase = booking;
    this.modalService
      .open(this.PaymentReceiptUploadModal, { size: 'lg', centered: true })
      .result.then(
        (result: string) => console.log('Modal closed:', result),
        () => {},
      );
  }

  onFileXSelected(event: any, id: number): void {
    this.fileChosen[id] = event.target.files.length > 0;
    const target = event.target as HTMLInputElement;
    const file: File | null = (target.files as FileList)[0] || null;

    if (!file) return;

    if (file.size > 5148576) {
      Swal.fire({
        title: 'File size exceeds 5 MB',
        text: 'Please upload a smaller file.',
        icon: 'warning',
      });
      target.value = '';
      return;
    }

    this.fileDataX = file;
    this.fileStatus = true;

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64Data = result.split(',')[1];
      this.FileDataX = base64Data;
      this.fileName = file.name;
    };
  }

  UpdateFileDocument(Id: number, Model: any): void {
    this.loadingIndicator = true;

    if (this.fileChosen[Id]) {
      const formData = new FormData();
      formData.append('BookingId', Id.toString());
      formData.append('ReceiptRemarks', this.ReceiptRemarks);
      formData.append('PaymentReceiptUrl', this.fileName || '');
      formData.append('PaymentReceiptData', this.FileDataX || '');
      formData.append('UserId', this.UserId);
      this.CIFwebService.UploadPaymentReceipt(formData).subscribe({
        next: (data: any) => {
          const returnId = data.item1[0]?.returnId;
          const message = data.item1[0]?.msg;

          if (returnId === 1 || returnId === -1) {
            Swal.fire({
              title:
                returnId === 1 ? 'Upload Successful' : 'Receipt Already Exists',
              text:
                returnId === 1
                  ? 'Receipt saved successfully!'
                  : message || 'A receipt has already been uploaded.',
              icon: returnId === 1 ? 'success' : 'warning',
            }).then(() => {
              Model.close();
              this.LoadPageDetails();
            });
          } else if (returnId === 0) {
            Swal.fire({
              title: 'Upload Failed',
              text: message || 'Failed to upload receipt. Please try again.',
              icon: 'error',
              timer: 2000,
              showConfirmButton: false,
            });
          }
          this.loadingIndicator = false;
        },
        error: () => {
          Swal.fire({
            title: 'Error',
            text: 'Internal Server error',
            icon: 'error',
            showConfirmButton: false,
          });
          this.loadingIndicator = false;
        },
      });
    }
  }

  private refreshData() {
    const currentUrl = this.router.url;
    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigate([currentUrl]);
    });
  }
}
