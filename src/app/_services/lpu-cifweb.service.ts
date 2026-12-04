import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { StorageService } from './storage.service';
import { EventModel } from '../_model/Event.model';
import { observableToBeFn } from 'rxjs/internal/testing/TestScheduler';
import { environment } from 'src/environments/environment';

const AUTH_API = environment.apiUrl;
const AUTH_API_LOCAL = environment.apiUrl;
const AUTH_API_LOCALS = environment.apiUrl;

@Injectable({
  providedIn: 'root',
})
export class LpuCIFWebService {
  baseUrl = AUTH_API;
  FileData: string;
  fileName: string;

  constructor(
    private http: HttpClient,
    private storageService: StorageService,
  ) {}

  /**
   * Centralized error handling method for all API calls.
   * Returns a safe fallback value to prevent UI errors.
   * @param operation - The name of the API operation that failed
   * @param fallbackValue - The default value to return on error
   * @returns An Observable with the fallback value
   */
  private handleError<T>(
    operation: string,
    fallbackValue: T,
  ): (error: any) => Observable<T> {
    return (error: any): Observable<T> => {
      console.error(`${operation} failed:`, error);
      // Return the fallback value with user-friendly error message to prevent UI crashes
      const userFriendlyMessage = '';

      // For array fallbacks, return the empty array with error flag
      if (Array.isArray(fallbackValue)) {
        return of({
          data: fallbackValue,
          error: true,
          message: userFriendlyMessage,
        } as unknown as T);
      }
      // For null/nothing fallbacks, return error response object
      if (fallbackValue === null || fallbackValue === undefined) {
        return of({
          error: true,
          message: userFriendlyMessage,
        } as unknown as T);
      }
      return of({
        ...fallbackValue,
        error: true,
        message: userFriendlyMessage,
      } as unknown as T);
    };
  }

  folderUrl = 'https://files.lpu.in/umsweb/webftp/CIFDocuments/';

  getFolderUrl(): string {
    return this.folderUrl;
  }

  ReuploadBookingSampleSheet(bookingSampleData: FormData): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + token);
    return this.http.post(
      AUTH_API + 'api/LpuCIF/ReuploadBookingSampleSheet',
      bookingSampleData,
      { headers },
    );
  }

  GetInternalUserDetails(Id: any): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http.get(`${AUTH_API}api/LpuCIF/GetCanidateDetails?UID=` + Id, {
      headers,
    });
  }

  GetEmployeeDetails(Id: any): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http.get(`${AUTH_API}api/LpuCIF/GetCanidateDetails?UID=` + Id, {
      headers,
    });
  }
  GetAdminEmployeeDetails(): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      //.set('Authorization', 'Bearer ' + this.Localtoken)
      .set('Content-Type', 'application/json');
    return this.http.get(AUTH_API + 'api/Mou/GetEmployeeDetails', { headers });
  }

  addBookingSlot(newBookingData: FormData): Observable<any> {
    let token = this.storageService.getUser();

    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + token);
    return this.http
      .post(AUTH_API + 'api/LpuCIF/NewBookingSlot', newBookingData, { headers })
      .pipe(
        catchError(
          this.handleError('addBookingSlot', {
            success: false,
            message: 'Failed to add booking slot',
          }),
        ),
      );
  }

  GetAllBookingSlot(UserEmailId: string): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(AUTH_API + 'api/LpuCIF/GetAllBookingSlot?UserId=' + UserEmailId, {
        headers,
      })
      .pipe(catchError(this.handleError('GetAllBookingSlot', [])));
  }
  GetAllBooking(): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(AUTH_API + 'api/LpuCIF/CIFGetAllAssignedTesttoStaff', { headers })
      .pipe(catchError(this.handleError('GetAllBooking', [])));
  }

  GetAllUploadedResultsByStaff(): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(AUTH_API + 'api/LpuCIF/CIFGetAllUploadedResultsByStaff', { headers })
      .pipe(catchError(this.handleError('GetAllUploadedResultsByStaff', [])));
  }
  GetAllBookingTests(): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(AUTH_API + 'api/LpuCIF/GetAllBookingTests', { headers })
      .pipe(catchError(this.handleError('GetAllBookingTests', [])));
  }

  MakePaymentforTest(newPaymentRecord: FormData): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + token);
    return this.http
      .post(AUTH_API + 'api/LpuCIF/MakePaymentNowNew', newPaymentRecord, {
        headers,
      })
      .pipe(
        catchError(
          this.handleError('MakePaymentforTest', {
            success: false,
            message: 'Payment failed',
          }),
        ),
      );
  }
  GetUserPaymentDetails(UserEmailId: string): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(
        AUTH_API + 'api/LpuCIF/GetUserPaymentDetails?UserId=' + UserEmailId,
        { headers },
      )
      .pipe(catchError(this.handleError('GetUserPaymentDetails', [])));
  }

  GetAllPaymentDetails(): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(AUTH_API + 'api/LpuCIF/GetAllPaymentDetails', { headers })
      .pipe(catchError(this.handleError('GetAllPaymentDetails', [])));
  }

  CIFResultsUploads(dataSoft: FormData): Observable<any> {
    let authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    return this.http
      .post(AUTH_API + 'api/LpuCIF/CIFResultsUploads', dataSoft, { headers })
      .pipe(
        catchError(
          this.handleError('CIFResultsUploads', {
            success: false,
            message: 'Results upload failed',
          }),
        ),
      );
  }

  /** CIFDownloadFiles expects the full https://files.lpu.in/umsweb/CIFDocuments/... URL. */
  private buildDownloadPayload(fileUrl: string): {
    fileName: string;
    folderPath: string;
  } {
    const resolvedUrl = this.resolveCifFileUrl(
      fileUrl,
      'https://files.lpu.in/umsweb/CIFDocuments/',
    );
    return { fileName: resolvedUrl || (fileUrl || '').trim(), folderPath: '' };
  }

  /** Resolve a document name/path against the page's document folder. */
  resolveCifFileUrl(fileUrl: string, baseUrl = ''): string {
    const value = (fileUrl || '').trim();
    if (!value || /^(null|undefined|na|n\/a)$/i.test(value)) {
      return '';
    }
    if (/^(https?:)?\/\//i.test(value) || value.startsWith('blob:') || value.startsWith('data:')) {
      return value;
    }
    const cleanRelative = value.replace(/^\/+/, '');
    if (/^umsweb\//i.test(cleanRelative)) {
      return `https://files.lpu.in/${cleanRelative}`;
    }
    if (!baseUrl) {
      return value;
    }
    return `${baseUrl.replace(/\/+$/, '')}/${cleanRelative}`;
  }

  /** Sample sheets, MOU documents and other CIF files are publicly served from files.lpu.in. */
  isPublicCifFileUrl(fileUrl: string): boolean {
    return /^https?:\/\/files\.lpu\.in\/umsweb\/CIFDocuments\//i.test(
      (fileUrl || '').trim(),
    );
  }

  triggerBrowserDownload(url: string, _fallbackName = 'Document'): void {
    const opened = window.open(url, '_blank', 'noopener');
    if (!opened) {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }

  /**
   * Extract the single file returned inside DownloadedFiles.zip by CIFDownloadFiles.
   * Returns null if the ZIP archive has 0 entries (backend failed to fetch the file).
   */
  private async extractSingleFileFromZip(
    zipBlob: Blob,
    fallbackName: string,
  ): Promise<{ blob: Blob; fileName: string } | null> {
    const buffer = await zipBlob.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);

    // Locate End of Central Directory (0x06054b50)
    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) {
      return { blob: zipBlob, fileName: fallbackName };
    }

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    if (totalEntries === 0) {
      return null;
    }

    const cdOffset = view.getUint32(eocdOffset + 16, true);
    if (cdOffset + 46 > bytes.length || view.getUint32(cdOffset, true) !== 0x02014b50) {
      return { blob: zipBlob, fileName: fallbackName };
    }

    const compressionMethod = view.getUint16(cdOffset + 10, true);
    const compressedSize = view.getUint32(cdOffset + 20, true);
    const fileNameLen = view.getUint16(cdOffset + 28, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);
    const entryName = new TextDecoder().decode(
      bytes.slice(cdOffset + 46, cdOffset + 46 + fileNameLen),
    );
    const extractedName = entryName.split('/').pop() || fallbackName;

    if (
      localHeaderOffset + 30 > bytes.length ||
      view.getUint32(localHeaderOffset, true) !== 0x04034b50
    ) {
      return { blob: zipBlob, fileName: fallbackName };
    }

    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compressedBytes = bytes.slice(dataStart, dataStart + compressedSize);

    if (compressionMethod === 0) {
      return { blob: new Blob([compressedBytes]), fileName: extractedName };
    }

    const DecompressionStreamCtor = (window as any).DecompressionStream;
    if (compressionMethod === 8 && DecompressionStreamCtor) {
      const ds = new DecompressionStreamCtor('deflate-raw');
      const decompressedBuffer = await new Response(
        new Blob([compressedBytes]).stream().pipeThrough(ds),
      ).arrayBuffer();
      return { blob: new Blob([decompressedBuffer]), fileName: extractedName };
    }

    const zipFallbackName = `${fallbackName.replace(/\.[^.]+$/, '') || 'DownloadedFiles'}.zip`;
    return { blob: zipBlob, fileName: zipFallbackName };
  }

  /**
   * Download a CIF document from any dashboard page through CIFDownloadFiles.
   */
  downloadCifDocument(fileUrl: string, baseUrl = '', forceApi = true): void {
    const url = this.resolveCifFileUrl(fileUrl, baseUrl);
    if (!url) {
      Swal.fire('Error', 'No document found for this record.', 'error');
      return;
    }

    if (!forceApi && this.isPublicCifFileUrl(url)) {
      this.triggerBrowserDownload(url);
      return;
    }

    Swal.fire({
      title: 'Downloading...',
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading(null);
      },
    });

    this.downloadFile(url).subscribe({
      next: async (blob: Blob) => {
        if (!blob || blob.size === 0) {
          Swal.close();
          Swal.fire('Error', 'The downloaded file is empty.', 'error');
          return;
        }

        if (
          blob.type === 'application/json' ||
          blob.type === 'application/problem+json' ||
          blob.type.startsWith('text/html')
        ) {
          let message = 'Download failed or file not found on server';
          if (!blob.type.startsWith('text/html')) {
            try {
              const errorMsg = JSON.parse(await blob.text());
              message = errorMsg.message || errorMsg.title || message;
            } catch {
              // Keep the generic message when the response is not valid JSON.
            }
          }
          Swal.close();
          Swal.fire('Error', message, 'error');
          return;
        }

        let finalBlob = blob;
        let finalName = url.split('?')[0].split('/').pop() || 'Document.pdf';

        const headerBytes = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
        const isZip =
          blob.type === 'application/zip' ||
          blob.type === 'application/x-zip-compressed' ||
          (headerBytes.length >= 2 && headerBytes[0] === 0x50 && headerBytes[1] === 0x4b);

        if (isZip) {
          try {
            const extracted = await this.extractSingleFileFromZip(blob, finalName);
            if (!extracted) {
              Swal.close();
              Swal.fire('Error', 'Download failed or file not found on server.', 'error');
              return;
            }
            finalBlob = extracted.blob;
            finalName = extracted.fileName;
          } catch {
            finalName = `${finalName.replace(/\.[^.]+$/, '') || 'DownloadedFiles'}.zip`;
          }
        }

        const downloadUrl = window.URL.createObjectURL(finalBlob);
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = finalName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(downloadUrl);
        Swal.close();
      },
      error: async (err) => {
        Swal.close();
        if (!forceApi && this.isPublicCifFileUrl(url)) {
          this.triggerBrowserDownload(url);
          return;
        }
        let message = 'Could not connect to the server';
        if (err?.error instanceof Blob) {
          try {
            const errorMsg = JSON.parse(await err.error.text());
            message = errorMsg.message || errorMsg.title || 'Download failed';
          } catch {
            message = 'Download failed';
          }
        } else if (err?.error?.message) {
          message = err.error.message;
        }
        Swal.fire('Error', message, 'error');
      },
    });
  }

  downloadFile(fileUrl: string): Observable<Blob> {
    const payload = this.buildDownloadPayload(fileUrl);
    const token = this.storageService.getUser();
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      Accept: '*/*',
      Authorization: `Bearer ${token}`,
      // 'Authorization': `Bearer ${this.authToken}`
    });
    return this.http.post(
      AUTH_API + 'api/LpuCIF/DownloadCIFFiles/CIFDownloadFiles',
      payload,
      {
        // 'https://projectsapi.lpu.in/api/Mou/DownloadMOUFiles/MOUDownloadFiles', payload, {
        headers: headers,
        responseType: 'blob',
      },
    );
  }

  getStudentById(regNo: any): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      // .set('Authorization', 'Bearer ' + this.authToken)
      .set('Content-Type', 'application/json');
    return this.http
      .get(
        // AUTH_API + 'api/LpuCIF/GetStudentById?RegNo='+regNo, {headers});
        AUTH_API_LOCAL + 'api/LpuCIF/GetStudentById?RegNo=' + regNo,
        { headers },
      )
      .pipe(catchError(this.handleError('getStudentById', null)));
  }

  // GetAllBooksDetails(): Observable<any> {
  //   const httpOptions = {
  //     headers: new HttpHeaders({
  //       'Authorization': `Bearer ${this.authToken}`
  //     })
  //   };
  //   return this.http.get<any>(`${this.baseUrl}api/LpuJournal/GetAllJournalData`, httpOptions)
  //     .pipe(catchError(this.handleError('GetAllBooksDetails', [])));
  // }

  //   GetAllEventDetails(): Observable<any> {
  //   let token = this.storageService.getUser();
  //   let headers = new HttpHeaders()
  //     .set('Authorization', 'Bearer ' + this.authToken)
  //     .set('Content-Type', 'application/json');
  //   return this.http.get(
  //     AUTH_API + 'api/LpuCIF/GetAllCifEventDetails',
  //     // 'https://localhost:7125/api/LpuCIF/GetAllCifEventDetails',
  //     { headers }
  //   ).pipe(catchError(this.handleError('GetAllEventDetails', [])));
  // }

  // GetDuationAndPrice(AnalysisId: any, UserId: any, Duration: string): Observable<any> {
  //   let token = this.storageService.getUser();

  //   const httpOptions = {
  //     headers: new HttpHeaders({
  //       'Authorization': `Bearer ${token}`
  //     })
  //   };
  //   return this.http.get<any>(`${this.baseUrl}api/LpuCIF/GetDuationAndPrice?AnalysisId=` + AnalysisId + `&UserId=` + UserId + `&Duration=` + Duration, httpOptions)
  //     .pipe(catchError(this.handleError('GetDuationAndPrice', null)));
  // }

  // GetAnalysisDetails(InstrumentId: any): Observable<any> {
  //   let token = this.storageService.getUser();

  //   const httpOptions = {
  //     headers: new HttpHeaders({
  //       'Authorization': `Bearer ${token}`
  //     })
  //   };
  //   return this.http.get<any>(`${this.baseUrl}api/LpuCIF/GetInstrumentWiseAnalysisDetails?InstrumentId=` + InstrumentId, httpOptions)
  //     .pipe(catchError(this.handleError('GetAnalysisDetails', [])));
  // }

  //   GetInstrumentsDetails(): Observable<any> {
  //   const httpOptions = {
  //     headers: new HttpHeaders({
  //       'Authorization': `Bearer ${this.authToken}`
  //     })
  //   };
  //   return this.http.get<any>(`${this.baseUrl}api/LpuCIF/GetInstrumentsDetails`, httpOptions)
  //     .pipe(catchError(this.handleError('GetInstrumentsDetails', [])));
  // }
  //   // New Logic for Login Page
  // GetAuthoriseUserData(loginData: FormData): Observable<any> {
  //   let authToken = this.storageService.getUser();
  //   const headers = new HttpHeaders()
  //     .set('Authorization', 'Bearer ' + authToken)
  //   return this.http.post(
  //     AUTH_API_LOCAL + 'api/LpuCIF/GetUserDataIdWise', loginData, { headers }
  //   ).pipe(catchError(this.handleError('GetAuthoriseUserData', { success: false, message: 'Error' })));
  // }

  // GetChargesDetails(Id: any): Observable<any> {
  //   let token = this.storageService.getUser();
  //   let headers = new HttpHeaders()
  //     .set('Authorization', 'Bearer ' + token)
  //     .set('Content-Type', 'application/json');
  //   return this.http.get(
  //     // AUTH_API + 'api/LpuCIF/GetAGetInstrumentChargesDetailsllSpecifications', { headers }
  //     AUTH_API_LOCAL + 'api/LpuCIF/GetInstrumentChargesDetails?InstrumentID=' + Id, { headers }
  //   ).pipe(catchError(this.handleError('GetChargesDetails', null)));
  // }
  //   getLpuHeader(): Observable<any> {
  //   // return this.http.get('https://localhost:7125/api/LpuCIFHeaderFooter/GetLpuHeader');
  //   return this.http.get(AUTH_API + 'api/LpuCIFHeaderFooter/GetLpuHeader');
  // }

  // getLpuFooter(): Observable<any> {
  //   // return this.http.get('https://localhost:7125/api/LpuCIFHeaderFooter/GetLpuFooter');
  //   return this.http.get(AUTH_API + 'api/LpuCIFHeaderFooter/GetLpuFooter');
  // }

  // fetchSpecifications(): Observable<any> {
  //   let token = this.storageService.getUser();
  //   let headers = new HttpHeaders()
  //     .set('Authorization', 'Bearer ' + this.authToken)
  //     .set('Content-Type', 'application/json');
  //   return this.http.get(
  //     AUTH_API + 'api/LpuCIF/GetAllSpecifications', { headers }
  //   ).pipe(catchError(this.handleError('fetchSpecifications', [])));
  // }
  // GetAllInstrumentsData(): Observable<any> {
  //   let headers = new HttpHeaders()
  //     .set('Authorization', 'Bearer ' + this.authToken)
  //     .set('Content-Type', 'application/json');
  //   return this.http.get(
  //     AUTH_API + 'api/LpuCIF/GetAllInstruments',
  //     { headers }
  //   ).pipe(catchError(this.handleError('GetAllInstrumentsData', [])));
  // }

  // GetAllInstruments(): Observable<any> {
  //   let token = this.storageService.getUser();
  //   let headers = new HttpHeaders()
  //     .set('Authorization', 'Bearer ' + this.authToken)
  //     .set('Content-Type', 'application/json');
  //   return this.http.get(
  //     AUTH_API + 'api/LpuCIF/GetInstrumentsDetails',
  //     { headers }
  //   ).pipe(catchError(this.handleError('GetAllInstruments', [])));
  // }

  // GetAnalysisData(Id: any, TypeId: any): Observable<any> {
  //   let token = this.storageService.getUser();
  //   let headers = new HttpHeaders()
  //     .set('Authorization', 'Bearer ' + token)
  //     .set('Content-Type', 'application/json');
  //   return this.http.get(
  //     AUTH_API + 'api/LpuCIF/GetAnalysisIdWisePriceDetails?AnalysisId=' + Id + '&TypeId=' + TypeId,
  //     { headers }
  //   ).pipe(catchError(this.handleError('GetAnalysisData', null)));
  // }

  // NewUserSignUp(newUserData: FormData): Observable<any> {
  //   let token = this.storageService.getUser();
  //   // "Content-Type": "multipart/form-data"
  //   let headers = new HttpHeaders()
  //     .set('Authorization', 'Bearer ' + token)
  //   // .set('Content-Type', 'multipart/form-data');
  //   return this.http.post(
  //     //  'https://localhost:7125/api/LpuCIF/CIFNewUserSignUpInsert', newUserData, { headers }
  //     AUTH_API + 'api/LpuCIF/CIFNewUserSignUpInsert', newUserData, { headers }
  //   );// for new user account creatinng
  // }
  //   // New Logic for Internal user login
  // NewUserRecord(newUserData: FormData): Observable<any> {
  //   let token = this.storageService.getUser();
  //   let headers = new HttpHeaders()
  //     .set('Authorization', 'Bearer ' + token)
  //   return this.http.post(
  //     AUTH_API_LOCAL + 'api/LpuCIF/CreateCIFUserAccount', newUserData, { headers }
  //   ).pipe(catchError(this.handleError('NewUserRecord', { success: false, message: 'Error' })));
  // }

  CIFUpdateStatusInstruments(dataSoft: FormData): Observable<any> {
    let authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    return this.http
      .post(AUTH_API + 'api/LpuCIF/CIFUpdateStatusInstruments', dataSoft, {
        headers,
      })
      .pipe(
        catchError(
          this.handleError('CIFUpdateStatusInstruments', {
            success: false,
            message: 'Status update failed',
          }),
        ),
      );
  }

  CIFAssignTestToStaff(dataSoft: FormData): Observable<any> {
    let authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken); // Added on 18-sep-25
    return this.http
      .post(AUTH_API + 'api/LpuCIF/CIFAssignTest', dataSoft, { headers })
      .pipe(
        catchError(
          this.handleError('CIFAssignTestToStaff', {
            success: false,
            message: 'Test assignment failed',
          }),
        ),
      );
  }

  GetUserResultsDetails(EmailId: any, BookingId: any): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(
        AUTH_API +
          'api/LpuCIF/GetUserResultsDetails?Uid=' +
          EmailId +
          '&BookingId=' +
          BookingId,
        { headers },
      )
      .pipe(catchError(this.handleError('GetUserResultsDetails', null)));
  }

  GetUserBookingStatus(UserEmailId: string): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      // .set('Authorization', 'Bearer ' + this.authToken)
      .set('Content-Type', 'application/json');
    return this.http
      .get(AUTH_API + 'api/LpuCIF/GetUserBookingStatus?Uid=' + UserEmailId, {
        headers,
      })
      .pipe(catchError(this.handleError('GetUserBookingStatus', [])));
  }

  GetAllUserData(): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(AUTH_API + 'api/LpuCIF/GetAllApprovedUserData', { headers })
      .pipe(catchError(this.handleError('GetAllUserData', [])));
  }

  // CIFUpdateUserDetails(UpdateUserData: FormData): Observable<any> {
  //   let authToken = this.storageService.getUser();
  //   let headers = new HttpHeaders()
  //     .set('Authorization', 'Bearer ' + authToken)
  //   return this.http.post(
  //     AUTH_API + 'api/LpuCIF/CIFChangePasswordDetails', UpdateUserData, { headers }
  //   ).pipe(catchError(this.handleError('CIFUpdateUserDetails', { success: false, message: 'User details update failed' })));
  // }

  GetUserAllBookingSlot(UserEmailId: string): Observable<any> {
    let authToken = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + authToken)
      .set('Content-Type', 'application/json');
    return this.http.get(
      AUTH_API + 'api/LpuCIF/GetAllUserBookingSlot?UserId=' + UserEmailId,
      { headers },
    );
  }

  GetDecodePaymentStatusDetails(Data: FormData): Observable<any> {
    return this.http.post(
      AUTH_API + 'api/LpuCIFHeaderFooter/DecodePaymentStatusDetails',
      Data,
    );
    // let authToken = this.storageService.getUser();
    // let headers = new HttpHeaders()
    //   .set('Authorization', 'Bearer ' + this.authToken)
    // return this.http.post(
    //   AUTH_API_LOCAL + 'api/LpuCIF/DecodePaymentStatusDetails', Data, { headers }
    // ).pipe(catchError(this.handleError('GetDecodePaymentStatusDetails', { success: false, message: 'Payment status decode failed' })));
  }
  GetUserPaymentStatusDetails(UserEmailId: string): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(
        AUTH_API +
          'api/LpuCIF/GetUserPaymentStatusDetails?UserId=' +
          UserEmailId,
        { headers },
      )
      .pipe(catchError(this.handleError('GetUserPaymentStatusDetails', [])));
  }

  InsertPaymentDetails(Data: any): Observable<any> {
    let authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    return this.http
      .post(
        AUTH_API_LOCAL + 'api/LpuCIF/AddPaymentDetails',
        Data,
        { headers },
        // AUTH_API + 'api/LpuCIF/AddPaymentDetails', Data, { headers }
      )
      .pipe(
        catchError(
          this.handleError('InsertPaymentDetails', {
            success: false,
            message: 'Payment insertion failed',
          }),
        ),
      );
  }

  UpdateInstrumentImageFile(dataSoft: FormData): Observable<any> {
    let authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    return this.http
      .post(
        AUTH_API + 'api/LpuCIF/UpdateInstrumentImage',
        dataSoft,
        // AUTH_API_LOCAL + 'api/LpuCIF/UpdateInstrumentImage',dataSoft,
        { headers },
      )
      .pipe(
        catchError(
          this.handleError('UpdateInstrumentImageFile', {
            success: false,
            message: 'Image update failed',
          }),
        ),
      );
  }

  CIFInstrumentUpdateDetails(dataSoft: FormData): Observable<any> {
    let authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    // .set('Authorization', 'Bearer ' + this.authToken)
    return this.http
      .post(
        AUTH_API_LOCAL + 'api/LpuCIF/UpdateInstrumentImage',
        dataSoft,
        // AUTH_API_LOCAL + 'api/LpuCIF/CIFInstrumentUpdateData',dataSoft,
        { headers },
      )
      .pipe(
        catchError(
          this.handleError('CIFInstrumentUpdateDetails', {
            success: false,
            message: 'Instrument update failed',
          }),
        ),
      );
  }

  NewCifFeedback(newFeedbackData: FormData): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + token);
    // .set('Content-Type', 'multipart/form-data');
    return this.http
      .post(AUTH_API_LOCALS + 'api/LpuCIF/NewFeedback', newFeedbackData, {
        headers,
      })
      .pipe(
        catchError(
          this.handleError('NewCifFeedback', {
            success: false,
            message: 'Feedback submission failed',
          }),
        ),
      );
  }

  NewSAmpleStatus(newSampleStatus: FormData): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + token);
    // .set('Content-Type', 'multipart/form-data');
    return this.http
      .post(AUTH_API + 'api/LpuCIF/CIFUpdateSampleStatus', newSampleStatus, {
        headers,
      })
      .pipe(
        catchError(
          this.handleError('NewSAmpleStatus', {
            success: false,
            message: 'Sample status update failed',
          }),
        ),
      );
  }
  GetAllSampleStatus(): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(AUTH_API + 'api/LpuCIF/GetAllSampleStatus', { headers })
      .pipe(catchError(this.handleError('GetAllSampleStatus', [])));
  }
  GetAllFeedbackdetails(): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(
        AUTH_API + 'api/LpuCIF/GetAllUserFeedbacks',
        { headers },
        // 'https://projectsapi.lpu.in/api/LpuCIF/GetAllUserFeedbacks', { headers }
      )
      .pipe(catchError(this.handleError('GetAllFeedbackdetails', [])));
  }
  GetUploadedResultDetails(UserEmailId: any): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      // .set('Authorization', 'Bearer ' + this.authToken)
      .set('Content-Type', 'application/json');
    return this.http
      .get(
        // AUTH_API + 'api/LpuCIF/GetUploadedResultDetails?UserId=' + UserEmailId, { headers }
        //  'https://localhost:7125/api/LpuCIF/GetUploadedResultDetails?UserId=' + UserEmailId, { headers }
        AUTH_API + 'api/LpuCIF/GetUploadedResultDetails?UserId=' + UserEmailId,
        { headers },
      )
      .pipe(catchError(this.handleError('GetUploadedResultDetails', [])));
  }
  GetAllUserLists(): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      .set('Content-Type', 'application/json');
    return this.http
      .get(
        AUTH_API + 'api/LpuCIF/GetCIFAssignTestProperties',
        { headers },
        // 'https://projectsapi.lpu.in/api/LpuCIF/GetCIFAssignTestProperties', { headers }
      )
      .pipe(catchError(this.handleError('GetAllUserLists', [])));
  }

  GetSampleStatus(UserEmailId: string): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      // .set('Authorization', 'Bearer ' + this.authToken)
      .set('Content-Type', 'application/json');
    return this.http
      .get(
        AUTH_API + 'api/LpuCIF/GetSampleStatusByUserId?UserId=' + UserEmailId,
        // 'https://localhost:7125/api/LpuCIF/GetSampleStatusByUserId?UserId=' + UserEmailId,
        { headers },
      )
      .pipe(catchError(this.handleError('GetSampleStatus', [])));
  }

  CIFNewEventsDetails(dataSoft: FormData): Observable<any> {
    var authToken = this.storageService.getUser();
    let headers = new HttpHeaders()
      // .set('Authorization', 'Bearer ' + authToken)
      .set('Authorization', 'Bearer ' + authToken);
    return this.http.post(AUTH_API + 'api/LpuCIF/CIFEventsUploads', dataSoft, {
      headers,
    });
    // 'https://localhost:7125/api/LpuCIF/CIFEventsUploads', dataSoft, { headers });
  }
  CIFUpdateEventsDetails(dataSoft: FormData): Observable<any> {
    var authToken = this.storageService.getUser();
    let headers = new HttpHeaders()
      // .set('Authorization', 'Bearer ' + authToken)
      .set('Authorization', 'Bearer ' + authToken);
    return this.http.post(
      AUTH_API + 'api/LpuCIF/UpdateCIFEventDetails',
      dataSoft,
      { headers },
    );
    // 'https://localhost:7125/api/LpuCIF/UpdateCIFEventDetails', dataSoft, { headers });
  }

  CIFLockUser(dataSoft: FormData): Observable<any> {
    let authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    //.set('Authorization', 'Bearer ' + this.Localtoken)
    return this.http
      .post(
        AUTH_API + 'api/LpuCIF/CIFLockUserLogin',
        dataSoft,
        { headers },
        //'https://localhost:7125/api/LpuCIF/CIFLockUserLogin', dataSoft, { headers }
      )
      .pipe(
        catchError(
          this.handleError('CIFLockUser', {
            success: false,
            message: 'User lock operation failed',
          }),
        ),
      );
  }

  // added on 10-sep-25

  UpdateUserDetails(UserData: FormData): Observable<any> {
    var authToken = this.storageService.getUser();
    let headers = new HttpHeaders()
      // .set('Authorization', 'Bearer ' + authToken)
      .set('Authorization', 'Bearer ' + authToken);
    return this.http.post(
      //  'https://localhost:7125/api/LpuCIF/CIUpdateUserDetails', UserData, { headers }
      AUTH_API + 'api/LpuCIF/CIUpdateUserDetails',
      UserData,
      { headers },
    );
  }

  // Added on 18-sep025
  ReAssignTestToStaff(dataSoft: FormData): Observable<any> {
    let authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    //.set('Authorization', 'Bearer ' + this.Localtoken)
    return this.http
      .post(
        //  'https://projectsapi.lpu.in/api/LpuCIF/CIFAssignTest', dataSoft, { headers }
        //  'https://localhost:7125/api/LpuCIF/ReAssignTesttoCIFStaff', dataSoft, { headers }
        AUTH_API + 'api/LpuCIF/ReAssignTesttoCIFStaff',
        dataSoft,
        { headers },
      )
      .pipe(
        catchError(
          this.handleError('ReAssignTestToStaff', {
            success: false,
            message: 'Test reassignment failed',
          }),
        ),
      );
  }

  ReplaceExcelSheetSample(newUserData: FormData): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + token);
    return this.http.post(
      //  'https://localhost:7125/api/LpuCIF/ReplaceExcelSheetSample', newUserData, { headers }
      AUTH_API + 'api/LpuCIF/ReplaceExcelSheetSample',
      newUserData,
      { headers },
    ); // for new user account creatinng
  }

  CIFUpdateEventsStatus(dataSoft: FormData): Observable<any> {
    var authToken = this.storageService.getUser();
    let headers = new HttpHeaders()
      // .set('Authorization', 'Bearer ' + authToken)
      .set('Authorization', 'Bearer ' + authToken);
    return this.http.post(
      AUTH_API + 'api/LpuCIF/UpdateEventsStatus',
      dataSoft,
      { headers },
    );
    // 'https://localhost:7125/api/LpuCIF/UpdateCIFEventDetails', dataSoft, { headers });
  }

  /**
   * Helper function to prepare the FormData payload for the API.
   * Your backend is expecting a [FromForm] CIFEventsDetailsModel.
   */
  private prepareFormData(
    event: EventModel,
    action: 'Insert' | 'Update' | 'Delete' | 'View',
  ): FormData {
    const formData = new FormData();

    // Map the model fields to FormData
    formData.append('Action', action);

    // EventId is needed for all operations except 'Insert'
    if (event.eventId !== null) {
      formData.append('EventId', event.eventId.toString());
    }

    // Required fields for Insert/Update
    if (action !== 'Delete' && action !== 'View') {
      formData.append('EventName', event.eventName);
      formData.append('EventDate', event.eventDate);
      formData.append('EventCategory', event.eventCategory);
      formData.append('EventDetails', event.eventDetails);
      formData.append('ImageUrl', event.imageUrl);
      formData.append('EventFileData', event.eventFileData || '');
      formData.append('DisapprovalReason', event.disapprovalReason || '');
      formData.append('LoginName', event.LoginName || 'DefaultUser');
    }

    return formData;
  }

  // --- CRUD Operations ---

  /**
   * The unified function to handle all CRUD operations for Events.
   * * @param data The FormData containing all event fields and the 'Action' parameter.
   * @param action The specific action ('Insert', 'Update', 'Delete', 'View')
   * @returns An Observable that resolves to the API response (e.g., success message or list of events).
   */
  EventsCrudOperation(
    data: FormData,
    action: 'Insert' | 'Update' | 'Delete' | 'View',
  ): Observable<any> {
    var authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    // .set('Authorization', 'Bearer ' + this.authToken)

    return this.http
      .post<any>(
        AUTH_API + 'api/LpuCIF/EventsCrudOperation',
        // `${this.baseUrl}${this.eventsEndpoint}`,
        data,
        { headers },
      )
      .pipe(
        catchError(
          this.handleError('EventsCrudOperation', {
            success: false,
            message: 'Events CRUD operation failed',
          }),
        ),
      );
  }

  getEvents(): Observable<any> {
    var authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    // .set('Authorization', 'Bearer ' + this.authToken)
    const viewEventModel: EventModel = {
      eventId: 0,
      eventName: '',
      eventDate: '',
      eventCategory: 'Upcoming', // Default value
      eventDetails: '',
      imageUrl: '',
    };
    // 2. Prepare FormData with Action='View'
    const formData = this.prepareFormData(viewEventModel, 'View');

    return this.http
      .post(AUTH_API + 'api/LpuCIF/EventsCrudOperation', formData, { headers })
      .pipe(catchError(this.handleError('getEvents', [])));
  }

  createEvent(event: EventModel): Observable<any> {
    var authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    // .set('Authorization', 'Bearer ' + this.authToken)
    const formData = this.prepareFormData(event, 'Insert');
    return this.http
      .post(AUTH_API + 'api/LpuCIF/EventsCrudOperation', formData, { headers })
      .pipe(
        catchError(
          this.handleError('createEvent', {
            success: false,
            message: 'Event creation failed',
          }),
        ),
      );
  }

  updateEvent(event: EventModel): Observable<any> {
    var authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    // .set('Authorization', 'Bearer ' + this.authToken)

    const formData = this.prepareFormData(event, 'Update');
    return this.http
      .post(AUTH_API + 'api/LpuCIF/EventsCrudOperation', formData, { headers })
      .pipe(
        catchError(
          this.handleError('updateEvent', {
            success: false,
            message: 'Event update failed',
          }),
        ),
      );
  }

  deleteEvent(eventId: number): Observable<any> {
    var authToken = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + authToken);
    // .set('Authorization', 'Bearer ' + this.authToken)
    const deleteEventModel: EventModel = {
      eventId: eventId,
      eventName: '',
      eventDate: '',
      eventCategory: 'Upcoming',
      eventDetails: '',
      imageUrl: '',
    };
    const formData = this.prepareFormData(deleteEventModel, 'Delete');
    return this.http
      .post(AUTH_API + 'api/LpuCIF/EventsCrudOperation', formData, { headers })
      .pipe(
        catchError(
          this.handleError('deleteEvent', {
            success: false,
            message: 'Event deletion failed',
          }),
        ),
      );
  }

  UploadPaymentReceipt(PaymentReceipt: FormData): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + token);
    return this.http.post(
      // 'https://localhost:7125/api/LpuCIF/CIFUploadPaymentReceipt', PaymentReceipt, { headers }
      AUTH_API + 'api/LpuCIF/CIFUploadPaymentReceipt',
      PaymentReceipt,
      { headers },
    ); // for new user account creatinng
  }

  GetBookingPaymentProofDetails(BookingId: any): Observable<any> {
    let token = this.storageService.getUser();
    let headers = new HttpHeaders()
      .set('Authorization', 'Bearer ' + token)
      // .set('Authorization', 'Bearer ' + this.authToken)
      .set('Content-Type', 'application/json');
    return this.http
      .get(
        // 'https://localhost:7125/api/LpuCIF/CIFGetBookingPaymentProofDetails?BookingId=' + BookingId, { headers })
        AUTH_API_LOCAL +
          'api/LpuCIF/CIFGetBookingPaymentProofDetails?UserId=' +
          BookingId,
        { headers },
      )
      .pipe(
        catchError(this.handleError('GetBookingPaymentProofDetails', null)),
      );
  }

  // Method to call the stored procedure for new instrument details with analysis
  callStoredProcedure(payload: any): Observable<any> {
    const formData = new FormData();

    // Append all payload properties to formData
    Object.keys(payload).forEach((key) => {
      if (payload[key] !== null && payload[key] !== undefined) {
        formData.append(key, payload[key]);
      }
    });

    let token = this.storageService.getUser();
    let headers = new HttpHeaders().set('Authorization', 'Bearer ' + token);

    return this.http
      .post(
        // 'https://localhost:7125/api/LpuCIF/CIFNewInstrumentDetails', formData, { headers })
        AUTH_API + 'api/LpuCIF/CIFNewInstrumentDetails',
        formData,
        { headers },
      )
      .pipe(
        catchError(this.handleError('callStoredProcedure', { NewId: null })),
      );
  }
}
