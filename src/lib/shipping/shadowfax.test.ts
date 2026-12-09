import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  calculateShadowfaxDeliveryQuote,
  estimateCartWeightKg,
  getOrderHandlingFeePaise,
} from './shadowfax-rates';

describe('shadowfax delivery quote & weight estimation', () => {
  const originalKey = process.env.SHADOWFAX_API_KEY;
  const originalPickup = process.env.SHADOWFAX_PICKUP_PINCODE;

  afterEach(() => {
    process.env.SHADOWFAX_API_KEY = originalKey;
    process.env.SHADOWFAX_PICKUP_PINCODE = originalPickup;
    vi.restoreAllMocks();
  });

  it('estimates cart weight in 0.5kg slabs from ml/g/piece variants', () => {
    expect(estimateCartWeightKg([])).toBe(0.5);
    expect(
      estimateCartWeightKg([
        { qty: 1, net_quantity: 500, net_unit: 'ml' }, // 0.55 kg
      ])
    ).toBe(1.0);
    expect(
      estimateCartWeightKg([
        { qty: 2, net_quantity: 250, net_unit: 'g' }, // 0.5 kg
      ])
    ).toBe(0.5);
  });

  it('calculates intracity vs intercity delivery quotes including GST in sandbox mode', async () => {
    delete process.env.SHADOWFAX_API_KEY;
    process.env.SHADOWFAX_PICKUP_PINCODE = '560068';

    const localQuote = await calculateShadowfaxDeliveryQuote({
      destinationPincode: '560034',
      weightKg: 0.5,
    });
    expect(localQuote.ok).toBe(true);
    expect(localQuote.pickupPincode).toBe('560068');
    expect(localQuote.zone).toBe('A');
    expect(localQuote.handlingFeePaise).toBe(
      localQuote.shippingRatePaise + localQuote.gstPaise
    );

    const keralaQuote = await calculateShadowfaxDeliveryQuote({
      destinationPincode: '682001',
      weightKg: 1.0,
    });
    expect(keralaQuote.ok).toBe(true);
    expect(keralaQuote.zone).toBe('C');
    expect(keralaQuote.handlingFeePaise).toBeGreaterThan(localQuote.handlingFeePaise);
  });

  it('uses live Shadowfax rate_calculator API when SHADOWFAX_API_KEY is configured', async () => {
    process.env.SHADOWFAX_API_KEY = 'live_test_token';
    process.env.SHADOWFAX_PICKUP_PINCODE = '560068';

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          message: 'Success',
          zone: 'E',
          shipping_rate: '69.00',
          gst: '12.42',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const quote = await calculateShadowfaxDeliveryQuote({
      destinationPincode: '110001',
      weightKg: 1.5,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(quote.mode).toBe('LIVE');
    expect(quote.zone).toBe('E');
    expect(quote.shippingRatePaise).toBe(6900);
    expect(quote.gstPaise).toBe(1242);
    expect(quote.handlingFeePaise).toBe(8142);
  });

  it('extracts handling_fee_paise cleanly from direct field or address_snapshot.delivery_quote', () => {
    expect(getOrderHandlingFeePaise({ handling_fee_paise: 8142 })).toBe(8142);
    expect(
      getOrderHandlingFeePaise({
        address_snapshot: { delivery_quote: { handling_fee_paise: 5310 } },
      })
    ).toBe(5310);
    expect(getOrderHandlingFeePaise({})).toBe(0);
  });
});
