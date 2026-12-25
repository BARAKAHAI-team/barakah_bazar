import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SHIPPING_SETTINGS,
  normalizeShippingSettings,
  resolveEffectiveHandlingFee,
} from './shipping-fee';

describe('shipping-settings', () => {
  it('normalizes invalid and empty values to safe defaults', () => {
    expect(normalizeShippingSettings(null)).toEqual({
      ...DEFAULT_SHIPPING_SETTINGS,
      updatedAt: undefined,
    });

    expect(
      normalizeShippingSettings({
        chargeShadowfaxFee: false,
        freeAboveRupees: -50,
      })
    ).toEqual({
      chargeShadowfaxFee: false,
      freeAboveRupees: null,
      updatedAt: undefined,
    });

    expect(
      normalizeShippingSettings({
        chargeShadowfaxFee: true,
        freeAboveRupees: 1499.4,
      })
    ).toEqual({
      chargeShadowfaxFee: true,
      freeAboveRupees: 1499,
      updatedAt: undefined,
    });
  });

  it('charges quoted Shadowfax fee when active and below threshold', () => {
    const result = resolveEffectiveHandlingFee({
      quotedHandlingFeePaise: 5310,
      subtotalPaise: 500,
      settings: { chargeShadowfaxFee: true, freeAboveRupees: 1499 },
    });

    expect(result).toEqual({
      handlingFeePaise: 5310,
      waived: false,
      reason: null,
    });
  });

  it('waives fee completely when chargeShadowfaxFee is false (e.g. ₹5 live payment test)', () => {
    const result = resolveEffectiveHandlingFee({
      quotedHandlingFeePaise: 5310,
      subtotalPaise: 500,
      settings: { chargeShadowfaxFee: false, freeAboveRupees: null },
    });

    expect(result).toEqual({
      handlingFeePaise: 0,
      waived: true,
      reason: 'Waived by store shipping settings',
    });
  });

  it('waives fee when order subtotal meets freeAboveRupees threshold', () => {
    const result = resolveEffectiveHandlingFee({
      quotedHandlingFeePaise: 5310,
      subtotalPaise: 150000,
      settings: { chargeShadowfaxFee: true, freeAboveRupees: 1499 },
    });

    expect(result).toEqual({
      handlingFeePaise: 0,
      waived: true,
      reason: 'Free delivery on orders ₹1,499+',
    });
  });
});
