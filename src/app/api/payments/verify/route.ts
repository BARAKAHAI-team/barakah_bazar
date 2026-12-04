import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyCheckoutSignature } from '@/lib/payments/razorpay';
import { memoryOrders } from '../../orders/route';
import { memoryPayments } from '../create/route';
import { createAdminClient } from '@/lib/supabase/admin';
import { finalizeOrderConfirmation } from '@/lib/orders/payment-helpers';

const schema = z.object({
  razorpay_order_id: z.string(),
  razorpay_payment_id: z.string(),
  razorpay_signature: z.string(),
});

function getSessionUser(req: NextRequest) {
  const cookie = req.cookies.get('bz_session');
  if (!cookie?.value) return null;
  try {
    return JSON.parse(cookie.value);
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: { code: 'UNAUTHORIZED', message: 'Login required.' } },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: 'INVALID_INPUT', message: 'Payment details required.' } },
        { status: 400 }
      );
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

    // Verify HMAC signature (only allow mock bypass in non-production for order_mock_ IDs)
    const secret = process.env.RAZORPAY_KEY_SECRET;
    const isMockOrder =
      process.env.NODE_ENV !== 'production' &&
      razorpay_order_id.startsWith('order_mock_') &&
      razorpay_signature === 'mock_signature_for_dev_mode';

    if (!isMockOrder) {
      if (!secret) {
        return NextResponse.json(
          { ok: false, error: { code: 'CONFIG_ERROR', message: 'Razorpay secret not configured.' } },
          { status: 500 }
        );
      }
      const isValid = verifyCheckoutSignature(
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        secret
      );
      if (!isValid) {
        return NextResponse.json(
          { ok: false, error: { code: 'INVALID_SIGNATURE', message: 'Payment signature mismatch.' } },
          { status: 400 }
        );
      }
    }

    // Find payment & order
    let targetOrder: any = null;

    if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      try {
        const supabase = createAdminClient() as any;

        // 1. Match exact razorpay_order_id in payments table first
        const { data: paymentRow } = await supabase
          .from('payments')
          .select('order_id')
          .eq('razorpay_order_id', razorpay_order_id)
          .maybeSingle();

        if (paymentRow?.order_id) {
          const { data: matchedOrder } = await supabase
            .from('orders')
            .select('*')
            .eq('id', paymentRow.order_id)
            .eq('user_id', session.userId)
            .maybeSingle();
          if (matchedOrder) targetOrder = matchedOrder;
        }

        // 2. Fallback to latest pending order for user
        if (!targetOrder) {
          const { data: dbOrders } = await supabase
            .from('orders')
            .select('*')
            .eq('user_id', session.userId)
            .eq('order_status', 'PENDING_PAYMENT')
            .order('created_at', { ascending: false })
            .limit(1);

          if (dbOrders && dbOrders.length > 0) {
            targetOrder = dbOrders[0];
          }
        }
      } catch (err) {
        console.warn('Supabase order lookup in verify error:', err);
      }
    }

    if (!targetOrder) {
      const orders = memoryOrders.get(session.userId) || [];
      for (const ord of orders) {
        const payment = memoryPayments.get(ord.id);
        if (payment && payment.razorpayOrderId === razorpay_order_id) {
          targetOrder = ord;
          break;
        }
      }

      if (!targetOrder && orders.length > 0) {
        // Fallback: match most recent pending order
        targetOrder = orders.find((o) => o.order_status === 'PENDING_PAYMENT');
      }
    }

    if (!targetOrder) {
      return NextResponse.json(
        { ok: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order could not be located.' } },
        { status: 404 }
      );
    }

    // Idempotency: if already confirmed/paid, return ok
    if (targetOrder.payment_status === 'PAID') {
      return NextResponse.json({
        ok: true,
        status: 'ALREADY_CAPTURED',
        orderNumber: targetOrder.order_number,
      });
    }

    await finalizeOrderConfirmation({
      order: targetOrder,
      userId: session.userId,
      paymentMethod: 'RAZORPAY',
      paymentStatus: 'PAID',
      paymentNote: `Payment confirmed via Razorpay (${razorpay_payment_id}).`,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
    });

    return NextResponse.json({
      ok: true,
      status: 'CONFIRMED',
      orderNumber: targetOrder.order_number,
      orderId: targetOrder.id,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { code: 'SERVER_ERROR', message: err.message } },
      { status: 500 }
    );
  }
}
