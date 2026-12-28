import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { StorageService } from 'src/app/_services/storage.service';
import {
  CifInstrument,
  PaymentDetails,
  PaymentRow,
  SaveResponse,
} from './offline-cif-payment.models';
import { environment } from 'src/environments/environment';

// the API returns a Tuple, so the result arrives as { item1: [ ... ] }
type ApiResult = { item1: SaveResponse[] };

@Injectable({ providedIn: 'root' })
export class OfflineCifPaymentService {
  private readonly url = `${environment.apiUrl.replace(/\/+$/, '')}/api/LpuCIF/OfflineCIFPaymentUpdates`;
  private readonly singleUrl = `${environment.apiUrl.replace(/\/+$/, '')}/api/LpuCIF/OfflineCIFPaymentUpdatesSingle`;
  private readonly APIUrl = `${environment.apiUrl.replace(/\/+$/, '')}/api/LpuCIFHeaderFooter`;
  private readonly APIUrl2 = `${environment.apiUrl.replace(/\/+$/, '')}/api/LpuCIF`;
  constructor(
    private readonly http: HttpClient,
    private readonly storageService: StorageService,
  ) {}

  private get authHeaders(): HttpHeaders {
    const userToken = this.storageService.getUser();
    const token =
      typeof userToken === 'string' && userToken.trim()
        ? userToken
        : environment.authToken;
    return new HttpHeaders().set('Authorization', 'Bearer ' + token);
  }

  getAllPaymentDetails(): Observable<PaymentDetails[]> {
    return this.http
      .get<any>(`${this.APIUrl2}/GetAllOfflinePaymentDetails`, {
        headers: this.authHeaders,
      })
      .pipe(
        map((res) => {
          const list = Array.isArray(res) ? res : (res?.item1 ?? []);
          return list.map((item: any): PaymentDetails => ({
            bookingId: item.bookingId ?? item.BookingId ?? '',
            instrumentName: item.instrumentName ?? item.InstrumentName ?? '',
            createdBy: item.createdBy ?? item.CreatedBy ?? '',
            offlineEntryRemarks:
              item.offlineEntryRemarks ?? item.OfflineEntryRemarks ?? '',
            analysisCharges:
              item.analysisCharges ?? item.AnalysisCharges ?? null,
            noOfSamples: item.noOfSamples ?? item.NoOfSamples ?? 0,
            totalCharges: item.totalCharges ?? item.TotalCharges ?? null,
            candidateName: item.candidateName ?? item.CandidateName ?? '',
            paymentStatus: item.paymentStatus ?? item.PaymentStatus ?? '',
            transactionNo: item.transactionNo ?? item.TransactionNo ?? '',
            paymentDate: item.paymentDate ?? item.PaymentDate ?? '',
          }));
        }),
      );
  }


  getInstruments(): Observable<CifInstrument[]> {
    return this.http
      .get<any>(`${this.APIUrl}/GetInstrumentsDetails`, {
        headers: this.authHeaders,
      })
      .pipe(
        map((res) => {
          const list = Array.isArray(res) ? res : (res?.item1 ?? []);
          return list
            .map((item: any) => ({
              id: String(item.instrumentId ?? item.id ?? '').trim(),
              name: String(item.instrumentName ?? item.name ?? '').trim(),
            }))
            .filter((item: CifInstrument) => item.id && item.name);
        }),
      );
  }

  save(body: {
    loginEmailId: string;
    updateExistingUnpaid: boolean;
    isSingleEntry: boolean;
    paymentYear?: number;
    rows: PaymentRow[];
  }): Observable<SaveResponse> {
    if (body.isSingleEntry) {
      const row = body.rows[0];
      const form = new FormData();
      form.append('BookingId', row.bookingId);
      form.append('InstrumentId', row.instrumentId);
      form.append('NoOfSamples', String(row.noOfSamples));
      form.append('Amount', String(row.amount));
      form.append('CandidateName', row.candidateName ?? '');
      form.append('CandidateEmailId', row.userEmailId ?? '');
      form.append('TransactionNo', row.transactionNo ?? '');
      form.append('Month', row.month ?? '');
      form.append('UniversityInstitution', row.university ?? '');
      form.append('IsInternalUser', row.userType ?? '');
      form.append('PaymentDate', row.paymentDate ?? '');
      form.append('Remarks', row.remarks ?? '');
      form.append('ScOperator', row.scOperator ?? '');
      form.append('LoginName', body.loginEmailId);
      form.append('UpdateExistingUnpaid', String(body.updateExistingUnpaid));
      return this.http
        .post<ApiResult>(this.singleUrl, form, { headers: this.authHeaders })
        .pipe(map((res) => res.item1[0]));
    }

    const payload = {
      loginEmailId: body.loginEmailId,
      updateExistingUnpaid: body.updateExistingUnpaid,
      paymentYear: body.paymentYear,
      records: body.rows.map(({ rowNo, ...r }) => ({ rowNum: rowNo, ...r })),
    };
    return this.http
      .post<ApiResult>(this.url, payload, { headers: this.authHeaders })
      .pipe(map((res) => res.item1[0]));
  }
}
