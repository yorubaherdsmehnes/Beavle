import { describe, expect, it } from 'vitest';
import { availableActions, evaluateTransition, type TransitionInput } from '../paymentMachine';

const base: TransitionInput = {
  role: 'owner', isRequester: false, status: 'SUBMITTED', action: 'APPROVE',
  hasEvidence: true, note: '', amountKobo: 1000, remainingKobo: 5000,
};
const run = (o: Partial<TransitionInput>) => evaluateTransition({ ...base, ...o });

describe('payment matrix (reduced flow)', () => {
  it('owner approves a submitted request that has evidence and fits the line', () => {
    expect(run({})).toEqual({ ok: true, next: 'APPROVED_FOR_PAYMENT' });
  });
  it('blocks approval without evidence', () => expect(run({ hasEvidence: false }).ok).toBe(false));
  it('blocks approval above the remaining amount, and allows exactly the remaining', () => {
    expect(run({ amountKobo: 5001 }).ok).toBe(false);
    expect(run({ amountKobo: 5000 }).ok).toBe(true);
  });
  it('blocks the requester from approving their own request', () => expect(run({ isRequester: true }).ok).toBe(false));
  it('blocks contractors and viewers from approving', () => {
    expect(run({ role: 'contractor' }).ok).toBe(false);
    expect(run({ role: 'viewer' }).ok).toBe(false);
  });
  it('send back needs a note; confirm needs a bank reference', () => {
    expect(run({ action: 'SEND_BACK' }).ok).toBe(false);
    expect(run({ action: 'SEND_BACK', note: 'wider photo' })).toEqual({ ok: true, next: 'MORE_INFO_REQUIRED' });
    expect(run({ status: 'APPROVED_FOR_PAYMENT', action: 'CONFIRM' }).ok).toBe(false);
    expect(run({ status: 'APPROVED_FOR_PAYMENT', action: 'CONFIRM', note: 'GTB-1' })).toEqual({ ok: true, next: 'PAYMENT_CONFIRMED' });
  });
  it('only the requester submits, resubmits and cancels early, and submit needs evidence', () => {
    const c = { role: 'contractor' as const, isRequester: true };
    expect(run({ ...c, status: 'DRAFT', action: 'SUBMIT' }).ok).toBe(true);
    expect(run({ ...c, status: 'DRAFT', action: 'SUBMIT', hasEvidence: false }).ok).toBe(false);
    expect(run({ ...c, status: 'DRAFT', action: 'SUBMIT', isRequester: false }).ok).toBe(false);
    expect(run({ ...c, status: 'MORE_INFO_REQUIRED', action: 'RESUBMIT' }).ok).toBe(true);
    expect(run({ ...c, status: 'SUBMITTED', action: 'CANCEL' }).ok).toBe(true);
  });
  it('the owner can cancel an approved request; nobody else can', () => {
    expect(run({ status: 'APPROVED_FOR_PAYMENT', action: 'CANCEL' }).ok).toBe(true);
    expect(run({ status: 'APPROVED_FOR_PAYMENT', action: 'CANCEL', role: 'contractor', isRequester: true }).ok).toBe(false);
  });
  it('finished and unbuilt states allow nothing', () => {
    for (const status of ['PAYMENT_CONFIRMED', 'REJECTED', 'CANCELLED', 'UNDER_REVIEW', 'DISPUTED'] as const) {
      for (const action of ['SUBMIT', 'APPROVE', 'CONFIRM', 'CANCEL', 'REJECT', 'SEND_BACK', 'RESUBMIT'] as const) {
        expect(run({ status, action, note: 'x' }).ok).toBe(false);
      }
    }
  });
  it('viewers are offered nothing', () => {
    const { action: _a, ...rest } = { ...base, role: 'viewer' as const };
    void _a;
    expect(availableActions(rest)).toEqual([]);
  });
});
