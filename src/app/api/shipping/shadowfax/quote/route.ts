import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { memoryCart } from '@/app/api/cart/route';
import { SEED_PRODUCTS } from '@/lib/catalog/seed-data';
import {
  calculateShadowfaxDeliveryQuote,
  checkShadowfaxServiceability,
  estimateCartWeightKg,
  WeightLineInput,
} from '@/lib/shipping/shadowfax';
import {
  getShippingSettings,
  resolveEffectiveHandlingFee,
} from '@/lib/shipping/shipping-settings';

function getSessionUser(req: NextRequest) {
  const cookie = req.cookies.get('bz_session');
  if (!cookie?.value) return null;
  try {
    return JSON.parse(cookie.value);
  } catch {
    return null;
  }
}

async function resolveCartQuoteInputs(userId: string): Promise<{
  lines: WeightLineInput[];
  subtotalPaise: number;
}> {
  try {
    if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      const supabase = createAdminClient() as any;
      const { data } = await supabase
        .from('cart_items')
        .select('qty, product_variants(label, net_quantity, net_unit, price_paise)')
        .eq('user_id', userId);

      if (Array.isArray(data) && data.length > 0) {
        let subtotalPaise = 0;
        const lines = data.map((row: any) => {
          const price = Number(row.product_variants?.price_paise || 0);
          subtotalPaise += price * Number(row.qty || 1);
          return {
            qty: row.qty,
            net_quantity: row.product_variants?.net_quantity ?? null,
            net_unit: row.product_variants?.net_unit ?? null,
            variant_label: row.product_variants?.label ?? null,
          };
        });
        return { lines, subtotalPaise };
      }
    }
  } catch {}

  const memLines = memoryCart.get(userId) || [];
  let subtotalPaise = 0;
  const lines = memLines.map((it) => {
    for (const p of SEED_PRODUCTS) {
      const v = p.variants.find((varItem) => varItem.id === it.variantId);
      if (v) {
        subtotalPaise += Number(v.price_paise || 0) * Number(it.qty || 1);
        return {
          qty: it.qty,
          net_quantity: v.net_quantity,
          net_unit: v.net_unit,
          variant_label: v.label,
        };
      }
    }
    return { qty: it.qty };
  });
  return { lines, subtotalPaise };
}

export async function GET(req: NextRequest) {
  const pincode = req.nextUrl.searchParams.get('pincode') || '';
  const serviceability = await checkShadowfaxServiceability(pincode);

  if (!serviceability.ok && serviceability.mode === 'VALIDATION') {
    return NextResponse.json(
      {
        ...serviceability,
        handlingFeePaise: 0,
        shippingRatePaise: 0,
        gstPaise: 0,
      },
      { status: 400 }
    );
  }

  const session = getSessionUser(req);
  let weightKg = Number(req.nextUrl.searchParams.get('weightKg')) || 0;
  let subtotalPaise = Number(req.nextUrl.searchParams.get('subtotalPaise')) || 0;
  if (session?.userId) {
    const cartInputs = await resolveCartQuoteInputs(session.userId);
    if (cartInputs.lines.length > 0) {
      weightKg = estimateCartWeightKg(cartInputs.lines);
    }
    if (cartInputs.subtotalPaise > 0) {
      subtotalPaise = cartInputs.subtotalPaise;
    }
  }
  if (!weightKg || weightKg <= 0) {
    weightKg = 0.5;
  }

  const [quote, shippingSettings] = await Promise.all([
    calculateShadowfaxDeliveryQuote({
      destinationPincode: serviceability.pincode,
      weightKg,
      estimatedDaysHint: serviceability.estimatedDays,
    }),
    getShippingSettings(),
  ]);

  const effectiveFee = resolveEffectiveHandlingFee({
    quotedHandlingFeePaise: quote.handlingFeePaise,
    subtotalPaise,
    settings: shippingSettings,
  });

  return NextResponse.json({
    ok: true,
    pincode: serviceability.pincode,
    pickupPincode: quote.pickupPincode,
    serviceable: serviceability.serviceable,
    prepaid: serviceability.prepaid,
    cod: serviceability.cod,
    estimatedDays: quote.estimatedDays || serviceability.estimatedDays,
    weightKg: quote.weightKg,
    zone: quote.zone,
    shippingRatePaise:
      serviceability.serviceable && !effectiveFee.waived ? quote.shippingRatePaise : 0,
    gstPaise: serviceability.serviceable && !effectiveFee.waived ? quote.gstPaise : 0,
    handlingFeePaise: serviceability.serviceable ? effectiveFee.handlingFeePaise : 0,
    quotedHandlingFeePaise: serviceability.serviceable ? quote.handlingFeePaise : 0,
    waived: serviceability.serviceable ? effectiveFee.waived : false,
    waivedReason: serviceability.serviceable ? effectiveFee.reason : null,
    mode: quote.mode,
    message: serviceability.serviceable
      ? `${serviceability.message}`
      : serviceability.message,
  });
}
