import { CifInstrument, PreviewRow } from './offline-cif-payment.models';

const norm = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
const key = (v: unknown) => norm(v).toLowerCase();
// ignores spaces and punctuation, so small differences from the instrument master still match
const loose = (v: unknown) => key(v).replace(/[^a-z0-9]/g, '');

/** rows: the sheet as an array of arrays, first row = headers. */
export function parseRows(rows: unknown[][], instruments: CifInstrument[]): PreviewRow[] {
  const headers = (rows[0] ?? []).map(key);
  const col = (...names: string[]) => {
    const i = headers.findIndex((h) => names.includes(h));
    if (i < 0) throw new Error(`Column "${names[0]}" is missing in the sheet.`);
    return i;
  };
  const c = {
    month: col('month'),
    form: col('form no.'),
    instrument: col('instrument name'),
    samples: col('no. of samples'),
    amount: col('amt'),
    txn: col('tansaction id', 'transaction id'), // the source sheet spells it "Tansaction"
    name: col('name'),
    university: col('university'),
    type: col('int/ext'),
    paid: col('paid'),
    // optional: add this column to the sheet to avoid typing emails in the grid
    email: headers.findIndex((h) => ['email', 'email id', 'useremailid', 'candidate email'].includes(h)),
    // optional: if blank/missing, defaults to the logged-in user's UID when submitted
    scOperator: headers.findIndex((h) =>
      ['scoperator', 'sc operator', 'sc. operator', 'operator', 'operator name', 'operator id'].includes(h),
    ),
  };
  const ids = new Map(instruments.map((i) => [loose(i.name), i.id]));

  return rows
    .slice(1)
    .map((r, i) => ({ r, rowNo: i + 2 })) // Excel row number
    .filter(({ r }) => r.some((v) => norm(v) !== ''))
    .map(({ r, rowNo }) => {
      const row: PreviewRow = {
        rowNo,
        month: norm(r[c.month]),
        bookingId: norm(r[c.form]).replace(/^`/, ''),
        instrumentName: norm(r[c.instrument]),
        instrumentId: ids.get(loose(r[c.instrument])) ?? '',
        noOfSamples: Number(r[c.samples] ?? 0),
        amount: Number(r[c.amount] ?? 0),
        transactionNo: norm(r[c.txn]) || null,
        candidateName: norm(r[c.name]) || null,
        university: norm(r[c.university]) || null,
        userType: key(r[c.type]).includes('internal') ? 'Internal' : 'External',
        paidStatus: norm(r[c.paid]),
        userEmailId: c.email < 0 ? '' : norm(r[c.email]),
        scOperator: c.scOperator < 0 ? null : norm(r[c.scOperator]) || null,
        selected: false,
      };
      return row;
    });
}

/** Blocking problem for a row, or '' when it can be submitted. */
export function rowError(r: PreviewRow): string {
  if (!r.bookingId) return 'Form no. is blank';
  // CIFBookingSlotMaster.BookingId is int
  if (!/^\d{1,9}$/.test(r.bookingId)) return 'Form no. must be a number';
  if (!/^(jan|feb|mar|apr|ap$|may|jun|jul|aug|sep|oct|nov|dec)/i.test(r.month)) return 'Month must be Jan to Dec';
  if (!r.instrumentId) return 'Select the instrument';
  if (!(r.amount > 0)) return 'Amount must be more than 0';
  if (!Number.isInteger(r.noOfSamples) || r.noOfSamples < 0) return 'Invalid sample count';
  const email = (r.userEmailId ?? '').trim();
  if (!email) return 'Candidate email is required';
  if (email.length > 50 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Invalid email';
  return '';
}

/** Rows sharing a form no. + instrument inside one file: the user should look at them. */
export function repeatedRows(rows: PreviewRow[]): Set<number> {
  const seen = new Map<string, number[]>();
  for (const r of rows) {
    const k = `${key(r.bookingId)}|${r.instrumentId || key(r.instrumentName)}`;
    seen.set(k, [...(seen.get(k) ?? []), r.rowNo]);
  }
  return new Set([...seen.values()].filter((v) => v.length > 1).flat());
}
