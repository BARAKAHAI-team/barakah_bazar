import { NextRequest, NextResponse } from 'next/server';
import { memoryOrders } from '../../route';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  finalizeOrderConfirmation,
  resolveOrderPaymentMethod,
} from '@/lib/orders/payment-helpers';
import { checkShadowfaxServiceability } from '@/lib/shipping/shadowfax';

function getSessionUser(req: NextRequest) {
  const cookie = req.cookies.get('bz_session');
  if (!cookie?.value) return null;
  try {
    return JSON.parse(cookie.value);
  } catch {
    return null;
  }
}

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: { code: 'UNAUTHORIZED', message: 'Login required.' } },
      { status: 401 }
    );
  }

  const { id } = await params;

  try {
    let targetOrder: any = null;
    let latestPayment: any = null;

    if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      try {
        const supabase = createAdminClient() as any;
        const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
        let query = supabase
          .from('orders')
          .select('*, order_items (*)')
          .eq('user_id', session.userId);

        query = isUUID ? query.eq('id', id) : query.eq('order_number', id);
        const { data: dbOrder, error } = await query.maybeSingle();

        if (!error && dbOrder) {
          targetOrder = {
            ...dbOrder,
            items: (dbOrder.order_items || []).map((it: any) => ({
              id: it.id,
              variantId: it.variant_id,
              qty: it.qty,
            })),
          };
          const { data: paymentRows } = await supabase
            .from('payments')
            .select('method, razorpay_order_id, status')
            .eq('order_id', dbOrder.id)
            .order('created_at', { ascending: false })
            .limit(1);
          latestPayment = paymentRows?.[0] || null;
        }
      } catch (err) {
        console.warn('Supabase order lookup in COD confirm error:', err);
      }
    }

    if (!targetOrder) {
      const orders = memoryOrders.get(session.userId) || [];
      targetOrder = orders.find((o) => o.id === id || o.order_number === id) || null;
    }

    if (!targetOrder) {
      return NextResponse.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Order not found.' } },
        { status: 404 }
      );
    }

    const currentMethod = resolveOrderPaymentMethod(targetOrder, latestPayment);
    if (targetOrder.order_status === 'CONFIRMED' && currentMethod === 'COD') {
      return NextResponse.json({
        ok: true,
        status: 'CONFIRMED',
        orderNumber: targetOrder.order_number,
        orderId: targetOrder.id,
      });
    }

    if (targetOrder.order_status !== 'PENDING_PAYMENT') {
      return NextResponse.json(
        { ok: false, error: { code: 'INVALID_STATUS', message: 'Order cannot be switched to COD.' } },
        { status: 400 }
      );
    }

    const pincode = targetOrder.address_snapshot?.pincode;
    if (pincode) {
      const svc = await checkShadowfaxServiceability(String(pincode));
      if (!svc.serviceable || !svc.cod) {
        return NextResponse.json(
          {
            ok: false,
            error: {
              code: 'COD_NOT_AVAILABLE',
              message: svc.serviceable
                ? `Cash on Delivery is not available for pincode ${pincode}.`
                : svc.message,
            },
          },
          { status: 400 }
        );
      }
    }

    await finalizeOrderConfirmation({
      order: targetOrder,
      userId: session.userId,
      paymentMethod: 'COD',
      paymentStatus: 'PENDING',
      paymentNote: 'Order confirmed via Cash on Delivery (COD). Payment to be collected on delivery.',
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
