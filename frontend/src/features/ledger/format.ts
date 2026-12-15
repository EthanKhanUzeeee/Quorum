import type { LedgerCategory } from '../../lib/types';

export const categoryLabels: Record<LedgerCategory, string> = {
  opening_balance: 'Opening balance',
  dues: 'Dues',
  fundraising: 'Fundraising',
  grant: 'Grant',
  participant_counterpart: 'Participant counterpart',
  sponsorship: 'Sponsorship',
  returned_cash: 'Returned cash',
  project_expense: 'Project expense',
  equipment: 'Equipment',
  fees: 'Fees',
  reversal: 'Reversal',
  other: 'Other',
};

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Splits the API's YYYY-MM-DD by hand so time zones cannot shift the day. */
export function dateParts(date: string): { year: string; month: string; day: string } {
  const [year, month, day] = date.split('-');
  return { year, month: months[Number(month) - 1], day };
}

export function formatDate(date: string): string {
  const { year, month, day } = dateParts(date);
  return `${month} ${Number(day)}, ${year}`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
}
