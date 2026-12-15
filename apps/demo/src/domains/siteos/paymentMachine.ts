import type { PaymentAction, PaymentStatus, SiteosRole } from './types';

/**
 * UI hints and unit tests only. The database function siteos_transition_payment is the source of truth
 * and re-checks everything. The parity test runs both against the same cases.
 */
export interface TransitionInput {
  role: SiteosRole;
  isRequester: boolean;
  status: PaymentStatus;
  action: PaymentAction;
  hasEvidence: boolean;
  note?: string | null;
  amountKobo: number;
  remainingKobo: number;
}

export type TransitionResult = { ok: true; next: PaymentStatus } | { ok: false; reason: string };

export function evaluateTransition(i: TransitionInput): TransitionResult {
  const deny = (reason: string): TransitionResult => ({ ok: false, reason });
  const note = (i.note ?? '').trim();
  const requesterOnly = i.isRequester && i.role !== 'viewer';

  switch (`${i.status}:${i.action}`) {
    case 'DRAFT:SUBMIT':
      if (!requesterOnly) return deny('Only the person who made the request can submit it.');
      if (!i.hasEvidence) return deny('Add at least one photo to this stage before submitting.');
      return { ok: true, next: 'SUBMITTED' };
    case 'DRAFT:CANCEL':
    case 'SUBMITTED:CANCEL':
    case 'MORE_INFO_REQUIRED:CANCEL':
      if (!requesterOnly) return deny('Only the person who made the request can cancel it.');
      return { ok: true, next: 'CANCELLED' };
    case 'SUBMITTED:APPROVE':
      if (i.role !== 'owner') return deny('Only the project owner can approve a request.');
      if (i.isRequester) return deny('You cannot approve your own request.');
      if (!i.hasEvidence) return deny('This stage has no photo evidence, so the request cannot be approved.');
      if (i.amountKobo > i.remainingKobo) {
        return deny('This request is larger than what is left on the stage budget. Raise the stage amount first, then approve.');
      }
      return { ok: true, next: 'APPROVED_FOR_PAYMENT' };
    case 'SUBMITTED:REJECT':
      if (i.role !== 'owner') return deny('Only the project owner can reject a request.');
      if (!note) return deny('Say why you are rejecting this, or use Send back to ask for changes.');
      return { ok: true, next: 'REJECTED' };
    case 'SUBMITTED:SEND_BACK':
      if (i.role !== 'owner') return deny('Only the project owner can send a request back.');
      if (!note) return deny('Write a short note telling the contractor what to fix.');
      return { ok: true, next: 'MORE_INFO_REQUIRED' };
    case 'MORE_INFO_REQUIRED:RESUBMIT':
      if (!requesterOnly) return deny('Only the person who made the request can resubmit it.');
      if (!i.hasEvidence) return deny('Add at least one photo to this stage before resubmitting.');
      return { ok: true, next: 'SUBMITTED' };
    case 'APPROVED_FOR_PAYMENT:CONFIRM':
      if (i.role !== 'owner') return deny('Only the project owner can record a payment.');
      if (!note) return deny('Enter the bank reference for this payment.');
      if (note.length < 5) return deny('That bank reference looks too short. Copy it from your bank receipt.');
      return { ok: true, next: 'PAYMENT_CONFIRMED' };
    case 'APPROVED_FOR_PAYMENT:CANCEL':
      if (i.role !== 'owner') return deny('Only the project owner can cancel an approved request.');
      return { ok: true, next: 'CANCELLED' };
    default:
      return deny(`That action is not available for a request in status ${i.status}.`);
  }
}

/** Actions to offer in the UI for the current person. The server still decides. */
export function availableActions(
  i: Omit<TransitionInput, 'action'>
): PaymentAction[] {
  const all: PaymentAction[] = ['SUBMIT', 'RESUBMIT', 'CANCEL', 'APPROVE', 'SEND_BACK', 'REJECT', 'CONFIRM'];
  return all.filter((action) => {
    const r = evaluateTransition({ ...i, action, note: 'filled-in' });
    return r.ok || /photo|larger than/.test(r.reason);
  });
}
