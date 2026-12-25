export interface ShippingSettings {
  chargeShadowfaxFee: boolean;
  freeAboveRupees: number | null;
  updatedAt?: string;
}

export const SHIPPING_SETTING_KEY = 'shipping_settings';

export const DEFAULT_SHIPPING_SETTINGS: ShippingSettings = {
  chargeShadowfaxFee: true,
  freeAboveRupees: null,
};

export function normalizeShippingSettings(raw: unknown): ShippingSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<ShippingSettings>;
  const chargeShadowfaxFee =
    typeof input.chargeShadowfaxFee === 'boolean' ? input.chargeShadowfaxFee : true;
  const rawFreeAbove = Number(input.freeAboveRupees);
  const freeAboveRupees =
    Number.isFinite(rawFreeAbove) && rawFreeAbove > 0 ? Math.round(rawFreeAbove) : null;

  return {
    chargeShadowfaxFee,
    freeAboveRupees,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : undefined,
  };
}

/**
 * Computes effective handling fee given admin shipping settings and cart/order subtotal.
 */
export function resolveEffectiveHandlingFee(params: {
  quotedHandlingFeePaise: number;
  subtotalPaise: number;
  settings: ShippingSettings;
}): { handlingFeePaise: number; waived: boolean; reason: string | null } {
  if (!params.settings.chargeShadowfaxFee) {
    return {
      handlingFeePaise: 0,
      waived: true,
      reason: 'Waived by store shipping settings',
    };
  }

  if (
    params.settings.freeAboveRupees &&
    params.subtotalPaise >= params.settings.freeAboveRupees * 100
  ) {
    return {
      handlingFeePaise: 0,
      waived: true,
      reason: `Free delivery on orders ₹${params.settings.freeAboveRupees.toLocaleString('en-IN')}+`,
    };
  }

  return {
    handlingFeePaise: Math.max(0, Math.round(params.quotedHandlingFeePaise || 0)),
    waived: false,
    reason: null,
  };
}
