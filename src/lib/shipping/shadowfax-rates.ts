const DEFAULT_PICKUP_PINCODE = '560068';

function getShadowfaxOriginUrl(): string {
  const raw = process.env.SHADOWFAX_BASE_URL || 'https://dale.shadowfax.in/api/v3';
  try {
    return new URL(raw).origin;
  } catch {
    return 'https://dale.shadowfax.in';
  }
}

export function getPickupPincode(): string {
  const pin = String(process.env.SHADOWFAX_PICKUP_PINCODE || DEFAULT_PICKUP_PINCODE).trim();
  return /^[1-9][0-9]{5}$/.test(pin) ? pin : DEFAULT_PICKUP_PINCODE;
}

export interface WeightLineInput {
  qty?: number;
  quantity?: number;
  net_quantity?: number | null;
  net_unit?: string | null;
  variant_label?: string | null;
}

/**
 * Estimates total shipment weight in kg from order/cart line quantities & net weights,
 * rounded up to the nearest 0.5 kg courier billing slab (minimum 0.5 kg).
 */
export function estimateCartWeightKg(items: WeightLineInput[]): number {
  if (!Array.isArray(items) || items.length === 0) return 0.5;

  let totalKg = 0;
  for (const item of items) {
    const qty = Math.max(1, Number(item.qty ?? item.quantity ?? 1) || 1);
    const netQty = Number(item.net_quantity);
    const unit = String(item.net_unit || '').toLowerCase();

    let unitKg = 0;
    if (Number.isFinite(netQty) && netQty > 0) {
      if (unit === 'g') {
        unitKg = netQty / 1000;
      } else if (unit === 'ml') {
        unitKg = (netQty / 1000) * 1.1;
      } else {
        unitKg = 0.5;
      }
    } else if (item.variant_label) {
      const m = String(item.variant_label).match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|l|litre)\b/i);
      if (m) {
        const val = Number(m[1]);
        const u = m[2].toLowerCase();
        if (u === 'kg') unitKg = val;
        else if (u === 'l' || u === 'litre') unitKg = val * 1.1;
        else if (u === 'g') unitKg = val / 1000;
        else if (u === 'ml') unitKg = (val / 1000) * 1.1;
      }
    }

    totalKg += (unitKg > 0 ? Math.max(0.15, unitKg) : 0.5) * qty;
  }

  return Math.max(0.5, Math.ceil(totalKg * 2) / 2);
}

export interface ShadowfaxDeliveryQuote {
  ok: boolean;
  pickupPincode: string;
  destinationPincode: string;
  weightKg: number;
  zone: string;
  shippingRatePaise: number;
  gstPaise: number;
  handlingFeePaise: number;
  estimatedDays: string | null;
  mode: 'LIVE' | 'SANDBOX' | 'VALIDATION';
  message: string;
}

function getZoneAndFallbackRate(
  pickupPincode: string,
  destinationPincode: string
): { zone: string; basePaise: number; perHalfKgPaise: number; estimatedDays: string } {
  const sameCity =
    pickupPincode.slice(0, 3) === destinationPincode.slice(0, 3) ||
    (pickupPincode.startsWith('560') && destinationPincode.startsWith('560'));

  if (sameCity) {
    return { zone: 'A', basePaise: 4500, perHalfKgPaise: 1500, estimatedDays: '1-2' };
  }

  const isKarnataka = /^5[6-9]/.test(destinationPincode);
  if (isKarnataka) {
    return { zone: 'B', basePaise: 5500, perHalfKgPaise: 2000, estimatedDays: '2-3' };
  }

  const isSouthOrMetro =
    /^[56]/.test(destinationPincode) ||
    destinationPincode.startsWith('400') ||
    destinationPincode.startsWith('110') ||
    destinationPincode.startsWith('201') ||
    destinationPincode.startsWith('122');
  if (isSouthOrMetro) {
    return { zone: 'C', basePaise: 6900, perHalfKgPaise: 2500, estimatedDays: '2-4' };
  }

  const isSpecialZone =
    destinationPincode.startsWith('18') ||
    destinationPincode.startsWith('19') ||
    destinationPincode.startsWith('78') ||
    destinationPincode.startsWith('79') ||
    destinationPincode.startsWith('744');
  if (isSpecialZone) {
    return { zone: 'E', basePaise: 11000, perHalfKgPaise: 3500, estimatedDays: '4-6' };
  }

  return { zone: 'D', basePaise: 8500, perHalfKgPaise: 3000, estimatedDays: '3-5' };
}

/**
 * Queries Shadowfax's Rate Calculator API (when live credentials exist) or computes
 * deterministic Shadowfax zone pricing from pickup_pincode to destination_pincode,
 * returning shipping_rate + GST combined as handlingFeePaise.
 */
export async function calculateShadowfaxDeliveryQuote(params: {
  destinationPincode: string;
  pickupPincode?: string;
  weightKg?: number;
  estimatedDaysHint?: string | null;
}): Promise<ShadowfaxDeliveryQuote> {
  const pickup = getPickupPincode();
  const originPin =
    params.pickupPincode && /^[1-9][0-9]{5}$/.test(params.pickupPincode.trim())
      ? params.pickupPincode.trim()
      : pickup;
  const destPin = String(params.destinationPincode || '').trim();
  const slabWeightKg = Math.max(0.5, Math.ceil((Number(params.weightKg) || 0.5) * 2) / 2);

  if (!/^[1-9][0-9]{5}$/.test(destPin)) {
    return {
      ok: false,
      pickupPincode: originPin,
      destinationPincode: destPin,
      weightKg: slabWeightKg,
      zone: '-',
      shippingRatePaise: 0,
      gstPaise: 0,
      handlingFeePaise: 0,
      estimatedDays: null,
      mode: 'VALIDATION',
      message: 'Please enter a valid 6-digit Indian pincode.',
    };
  }

  const apiKey = process.env.SHADOWFAX_API_KEY;
  if (apiKey && !apiKey.includes('placeholder')) {
    try {
      const originUrl = getShadowfaxOriginUrl();
      const res = await fetch(`${originUrl}/api/v1/clients/rate_calculator/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Token ${apiKey}`,
        },
        body: JSON.stringify({
          origin_pincode: Number(originPin),
          destination_pincode: Number(destPin),
          weight: slabWeightKg,
          service: 'forward',
        }),
      });

      const data = await res.json().catch(() => null);
      const rawRate = Number(data?.shipping_rate);
      if (res.ok && Number.isFinite(rawRate) && rawRate > 0) {
        const rawGst = Number(data?.gst);
        const shippingRatePaise = Math.round(rawRate * 100);
        const gstPaise = Number.isFinite(rawGst) && rawGst >= 0
          ? Math.round(rawGst * 100)
          : Math.round(shippingRatePaise * 0.18);
        const handlingFeePaise = shippingRatePaise + gstPaise;
        const zone = String(data?.zone || 'STD');

        return {
          ok: true,
          pickupPincode: originPin,
          destinationPincode: destPin,
          weightKg: slabWeightKg,
          zone,
          shippingRatePaise,
          gstPaise,
          handlingFeePaise,
          estimatedDays: params.estimatedDaysHint || '3-5',
          mode: 'LIVE',
          message: `Shadowfax Zone ${zone} delivery rate (${originPin} → ${destPin}).`,
        };
      }
      console.warn('[Shadowfax Rate API Warning] Falling back to zone rate table:', res.status, data);
    } catch (err: any) {
      console.warn('[Shadowfax Rate API Error] Falling back to zone rate table:', err?.message || err);
    }
  }

  const fallback = getZoneAndFallbackRate(originPin, destPin);
  const extraSlabs = Math.max(0, Math.round((slabWeightKg - 0.5) / 0.5));
  const shippingRatePaise = fallback.basePaise + extraSlabs * fallback.perHalfKgPaise;
  const gstPaise = Math.round(shippingRatePaise * 0.18);
  const handlingFeePaise = shippingRatePaise + gstPaise;

  return {
    ok: true,
    pickupPincode: originPin,
    destinationPincode: destPin,
    weightKg: slabWeightKg,
    zone: fallback.zone,
    shippingRatePaise,
    gstPaise,
    handlingFeePaise,
    estimatedDays: params.estimatedDaysHint || fallback.estimatedDays,
    mode: 'SANDBOX',
    message: `Shadowfax Zone ${fallback.zone} delivery fee (${originPin} → ${destPin}).`,
  };
}

export function getOrderHandlingFeePaise(order: any): number {
  const direct = Number(order?.handling_fee_paise);
  if (Number.isFinite(direct) && direct >= 0) return Math.round(direct);
  const snapshotFee = Number(order?.address_snapshot?.delivery_quote?.handling_fee_paise);
  if (Number.isFinite(snapshotFee) && snapshotFee >= 0) return Math.round(snapshotFee);
  return 0;
}

export function getOrderDeliveryQuote(order: any) {
  return order?.address_snapshot?.delivery_quote || null;
}
