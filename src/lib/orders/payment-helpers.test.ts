import { describe, it, expect, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { resolveOrderPaymentMethod } from './payment-method';
import { checkShadowfaxServiceability } from '@/lib/shipping/shadowfax';

describe('resolveOrderPaymentMethod', () => {
  it('returns COD when order.payment_method is COD', () => {
    expect(resolveOrderPaymentMethod({ payment_method: 'COD', payment_status: 'PENDING' })).toBe('COD');
  });

  it('returns COD when payment.method is COD', () => {
    expect(
      resolveOrderPaymentMethod({ payment_status: 'PENDING' }, { method: 'COD', razorpay_order_id: 'cod_123' })
    ).toBe('COD');
  });

  it('returns COD when razorpay_order_id uses cod_ prefix', () => {
    expect(
      resolveOrderPaymentMethod({ payment_status: 'PENDING' }, { method: null, razorpay_order_id: 'cod_abc' })
    ).toBe('COD');
  });

  it('defaults to RAZORPAY for prepaid or unannotated orders', () => {
    expect(resolveOrderPaymentMethod({ payment_status: 'PAID' })).toBe('RAZORPAY');
    expect(
      resolveOrderPaymentMethod({ payment_status: 'PENDING' }, { method: 'RAZORPAY', razorpay_order_id: 'order_123' })
    ).toBe('RAZORPAY');
  });
});

describe('checkShadowfaxServiceability (sandbox COD)', () => {
  it('enables COD in sandbox mode for valid serviceable pincodes', async () => {
    const res = await checkShadowfaxServiceability('560001');
    expect(res.ok).toBe(true);
    expect(res.serviceable).toBe(true);
    expect(res.cod).toBe(true);
  });

  it('rejects invalid pincodes', async () => {
    const res = await checkShadowfaxServiceability('0123');
    expect(res.ok).toBe(false);
    expect(res.serviceable).toBe(false);
    expect(res.cod).toBe(false);
  });
});
