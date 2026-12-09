import { createAdminClient } from '@/lib/supabase/admin';
import { SEED_PRODUCTS } from '@/lib/catalog/seed-data';
import { memoryCart } from '@/app/api/cart/route';
import { memoryPayments } from '@/app/api/payments/create/route';
import { OrderPaymentMethod, resolveOrderPaymentMethod } from './payment-method';

export { resolveOrderPaymentMethod };
export type { OrderPaymentMethod };

/**
 * Fetches latest payment method info for a batch of order IDs from Supabase `payments`.
 */
export async function fetchOrderPaymentMap(
  supabase: any,
  orderIds: string[]
): Promise<Map<string, { method?: string | null; razorpay_order_id?: string | null; status?: string | null }>> {
  const paymentMap = new Map<string, { method?: string | null; razorpay_order_id?: string | null; status?: string | null }>();
  if (!orderIds || orderIds.length === 0) return paymentMap;

  try {
    const { data: rows } = await supabase
      .from('payments')
      .select('order_id, method, razorpay_order_id, status, created_at')
      .in('order_id', orderIds)
      .order('created_at', { ascending: false });

    (rows || []).forEach((row: any) => {
      if (!paymentMap.has(row.order_id)) {
        paymentMap.set(row.order_id, row);
      }
    });
  } catch (err) {
    console.warn('Supabase payment map lookup warning:', err);
  }

  return paymentMap;
}

export interface FinalizeOrderParams {
  order: any;
  userId: string;
  paymentMethod: OrderPaymentMethod;
  paymentStatus: 'PENDING' | 'PAID';
  paymentNote: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  skipOrderUpdateInSupabase?: boolean;
}

/**
 * Finalizes a confirmed order across Supabase and in-memory stores:
 * updates order/payment records, appends status history, increments coupon usage,
 * clears the user's cart, and decrements in-memory variant stock.
 */
export async function finalizeOrderConfirmation({
  order,
  userId,
  paymentMethod,
  paymentStatus,
  paymentNote,
  razorpayOrderId,
  razorpayPaymentId,
  skipOrderUpdateInSupabase = false,
}: FinalizeOrderParams): Promise<void> {
  const now = new Date().toISOString();

  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const supabase = createAdminClient() as any;

      if (!skipOrderUpdateInSupabase) {
        await supabase
          .from('orders')
          .update({
            payment_method: paymentMethod,
            payment_status: paymentStatus,
            order_status: 'CONFIRMED',
            updated_at: now,
          })
          .eq('id', order.id);
      }

      if (paymentMethod === 'COD') {
        const codRef = `cod_${order.id}`;
        const { data: existingCodPayment } = await supabase
          .from('payments')
          .select('id')
          .eq('razorpay_order_id', codRef)
          .maybeSingle();

        if (!existingCodPayment && (order.total_paise ?? 0) > 0) {
          await supabase.from('payments').insert({
            order_id: order.id,
            razorpay_order_id: codRef,
            status: 'CREATED',
            amount_paise: Math.round(order.total_paise),
            method: 'COD',
          });
        }
      } else if (razorpayOrderId) {
        await supabase
          .from('payments')
          .update({
            razorpay_payment_id: razorpayPaymentId || null,
            status: 'CAPTURED',
            method: 'RAZORPAY',
            updated_at: now,
          })
          .eq('razorpay_order_id', razorpayOrderId);
      }

      await supabase.from('order_status_history').insert({
        order_id: order.id,
        status: 'CONFIRMED',
        note: paymentNote,
      });

      if (order.coupon_code) {
        const { data: cpn } = await supabase
          .from('coupons')
          .select('id, used_count')
          .eq('code', order.coupon_code)
          .maybeSingle();
        if (cpn) {
          await supabase
            .from('coupons')
            .update({ used_count: (cpn.used_count || 0) + 1 })
            .eq('id', cpn.id);
        }
      }

      await supabase.from('cart_items').delete().eq('user_id', userId);
    } catch (err) {
      console.warn('Supabase order finalization warning:', err);
    }
  }

  // Update in-memory order fields
  order.payment_method = paymentMethod;
  order.payment_status = paymentStatus;
  order.order_status = 'CONFIRMED';
  order.updated_at = now;
  if (!order.status_history) order.status_history = [];
  order.status_history.push({
    status: 'CONFIRMED',
    note: paymentNote,
    created_at: now,
  });

  // Reduce in-memory variant stock
  if (Array.isArray(order.items)) {
    for (const item of order.items) {
      const targetVariantId = item.variantId || item.variant_id;
      for (const prod of SEED_PRODUCTS) {
        const v = prod.variants.find((variant) => variant.id === targetVariantId);
        if (v) {
          v.stock = Math.max(0, v.stock - (item.qty || 1));
          break;
        }
      }
    }
  }

  // Clear in-memory cart
  memoryCart.delete(userId);

  // Update in-memory payment map
  if (paymentMethod === 'RAZORPAY') {
    const payRec = memoryPayments.get(order.id);
    if (payRec) {
      payRec.status = 'CAPTURED';
    }
  } else {
    memoryPayments.set(order.id, {
      id: `pay_cod_${order.id}`,
      orderId: order.id,
      razorpayOrderId: `cod_${order.id}`,
      status: 'CREATED',
      amountPaise: order.total_paise || 0,
    });
  }
}
