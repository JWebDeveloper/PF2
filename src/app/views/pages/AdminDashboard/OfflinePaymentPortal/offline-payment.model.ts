export interface OfflinePaymentModel {
  id?: number | null;
  offlinePaymentId?: number | null;
  bookingId: string;
  instrumentId: string | number;
  instrumentName?: string;
  noOfSamples: number;
  amount: number;
  candidateEmailId: string;
  universityInstitution: string;
  isInternalUser: 'Yes' | 'No';
  paymentDate: string;
  paymentProofUrl?: string;
  paymentProofData?: string;
  remarks: string;
  loginName?: string;
  action?: 'Insert' | 'Update' | 'Delete' | 'View';
}

export interface InstrumentOption {
  instrumentId: string | number;
  instrumentName: string;
  displayLabel: string;
}

export interface BookingRecord {
  bookingId?: string | number;
  newBookingId?: string | number;
  instrumentId?: string | number;
  instrumentName?: string;
  noOfSamples?: number;
  totalCharges?: number;
  userEmailId?: string;
  candidateName?: string;
  organisationName?: string;
  userRole?: string;
}

