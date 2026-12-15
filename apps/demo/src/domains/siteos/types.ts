export type SiteosRole = 'owner' | 'contractor' | 'viewer';

/** Full enum kept for forward compatibility. Only the reduced flow is reachable today. */
export type PaymentStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'MORE_INFO_REQUIRED'
  | 'APPROVED_FOR_PAYMENT'
  | 'REJECTED'
  | 'PAYMENT_CONFIRMED'
  | 'DISPUTED'
  | 'CANCELLED';

export type PaymentAction =
  | 'SUBMIT'
  | 'CANCEL'
  | 'APPROVE'
  | 'REJECT'
  | 'SEND_BACK'
  | 'RESUBMIT'
  | 'CONFIRM';

export const PAYMENT_STATUSES: PaymentStatus[] = [
  'DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'MORE_INFO_REQUIRED', 'APPROVED_FOR_PAYMENT',
  'REJECTED', 'PAYMENT_CONFIRMED', 'DISPUTED', 'CANCELLED',
];
export const PAYMENT_ACTIONS: PaymentAction[] = [
  'SUBMIT', 'CANCEL', 'APPROVE', 'REJECT', 'SEND_BACK', 'RESUBMIT', 'CONFIRM',
];
