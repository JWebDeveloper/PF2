export interface CifInstrument {
  id: string;
  name: string;
}

export interface PaymentRow {
  rowNo: number;
  bookingId: string;
  instrumentId: string;
  instrumentName?: string | null;
  candidateName?: string | null;
  userEmailId?: string | null;
  amount: number;
  noOfSamples: number;
  transactionNo?: string | null;
  university?: string | null;
  userType?: 'Internal' | 'External' | null;
  scOperator?: string | null;
  paymentDate?: string | null;
  month?: string;
  remarks?: string | null;
}
export interface PaymentDetails {
  bookingId: any;
  createdBy: any;
  offlineEntryRemarks: any;
  analysisCharges: any;
  noOfSamples: any;
  totalCharges: any;
  instrumentName: any;
  candidateName: any;
  paymentStatus: any;
  transactionNo: any;
  paymentDate: any;
}

export interface PreviewRow extends PaymentRow {
  month: string;
  instrumentName: string;
  paidStatus: string;
  selected: boolean;
}

export interface RowResult {
  rowNo: number;
  bookingId: string;
  paymentAction: string;
  bookingAction: string;
  message?: string | null;
  paymentIsOfflineEntry: boolean;
  bookingIsOfflineEntry: boolean;
  historyAction?: string;
}

export interface SaveResponse {
  success: boolean;
  message: string;
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  rows: RowResult[];
}
