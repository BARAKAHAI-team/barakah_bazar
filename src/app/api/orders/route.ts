import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { memoryCart } from '../cart/route';
import { memoryAddresses } from '../addresses/route';
import { SEED_PRODUCTS } from '@/lib/catalog/seed-data';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  fetchOrderPaymentMap,
  finalizeOrderConfirmation,
  OrderPaymentMethod,
  resolveOrderPaymentMethod,
} from '@/lib/orders/payment-helpers';
import {
  calculateShadowfaxDeliveryQuote,
  checkShadowfaxServiceability,
  estimateCartWeightKg,
  getOrderDeliveryQuote,
  getOrderHandlingFeePaise,
} from '@/lib/shipping/shadowfax';
import {
  getShippingSettings,
  resolveEffectiveHandlingFee,
} from '@/lib/shipping/shipping-settings';

export interface MemoryOrder {
  id: string;
  order_number: string;
  user_id: string;
  address_snapshot: any;
  notify_phone: string;
  notify_email?: string | null;
  subtotal_paise: number;
  handling_fee_paise?: number;
  coupon_code?: string | null;
  discount_paise: number;
  total_paise: number;
  payment_method?: OrderPaymentMethod;
  payment_status: 'PENDING' | 'PAID';
  order_status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'DELIVERED';
  items: any[];
  status_history: { status: string; note: string; created_at: string }[];
  created_at: string;
  updated_at: string;
}

export const memoryOrders: Map<string, MemoryOrder[]> = new Map();
let orderSeq = 1;

const createOrderSchema = z.object({
  addressId: z.string(),
  email: z.string().email().optional().or(z.literal('')),
  paymentMethod: z.enum(['RAZORPAY', 'COD']).optional().default('RAZORPAY'),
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

export async function GET(req: NextRequest) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: { code: 'UNAUTHORIZED', message: 'Login required.' } },
      { status: 401 }
    );
  }

  // 1. Check Supabase first
  try {
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const supabase = createAdminClient() as any;
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          order_items (*)
        `)
        .eq('user_id', session.userId)
        .order('created_at', { ascending: false });

      if (!error && data) {
        const paymentMap = await fetchOrderPaymentMap(
          supabase,
          data.map((o: any) => o.id)
        );
        const formatted = data.map((o: any) => ({
          id: o.id,
          order_number: o.order_number,
          user_id: o.user_id,
          address_snapshot: o.address_snapshot,
          notify_phone: o.notify_phone,
          notify_email: o.notify_email,
          subtotal_paise: o.subtotal_paise,
          handling_fee_paise: getOrderHandlingFeePaise(o),
          delivery_quote: getOrderDeliveryQuote(o),
          coupon_code: o.coupon_code,
          discount_paise: o.discount_paise,
          total_paise: o.total_paise,
          payment_method: resolveOrderPaymentMethod(o, paymentMap.get(o.id)),
          payment_status: o.payment_status,
          order_status: o.order_status,
          items: (o.order_items || []).map((it: any) => ({
            id: it.id,
            variantId: it.variant_id,
            name_snapshot: it.name_snapshot,
            variant_label_snapshot: it.variant_label_snapshot,
            sku_snapshot: it.sku_snapshot,
            image_path_snapshot: it.image_path_snapshot,
            qty: it.qty,
            unit_price_paise: it.unit_price_paise,
          })),
          status_history: [
            {
              status: o.order_status,
              note: `Order is ${o.order_status}`,
              created_at: o.created_at,
            },
          ],
          created_at: o.created_at,
          updated_at: o.updated_at,
        }));

        return NextResponse.json({ ok: true, orders: formatted });
      }
    }
  } catch (err) {
    console.warn('Supabase orders fetch error, using memory:', err);
  }

  const orders = (memoryOrders.get(session.userId) || []).map((o) => ({
    ...o,
    handling_fee_paise: getOrderHandlingFeePaise(o),
    delivery_quote: getOrderDeliveryQuote(o),
    payment_method: resolveOrderPaymentMethod(o),
  }));
  return NextResponse.json({ ok: true, orders });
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
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: 'INVALID_INPUT', message: 'Address is required.' } },
        { status: 400 }
      );
    }

    // 1. Load user cart items (Supabase or Memory)
    let cartLines: { variantId: string; qty: number }[] = [];

    try {
      if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
        const supabase = createAdminClient() as any;
        const { data: dbCart } = await supabase
          .from('cart_items')
          .select('variant_id, qty')
          .eq('user_id', session.userId);

        if (dbCart && dbCart.length > 0) {
          cartLines = dbCart.map((it: any) => ({ variantId: it.variant_id, qty: it.qty }));
        }
      }
    } catch {}

    if (cartLines.length === 0) {
      const memoryLines = memoryCart.get(session.userId) || [];
      cartLines = memoryLines.map((it) => ({ variantId: it.variantId, qty: it.qty }));
    }

    if (cartLines.length === 0) {
      return NextResponse.json(
        { ok: false, error: { code: 'EMPTY_CART', message: 'Your cart is empty.' } },
        { status: 400 }
      );
    }

    // 2. Validate line stock & build order lines
    const failedLines: { variantId: string; requested: number; available: number }[] = [];
    const hydratedLines: any[] = [];
    let subtotalPaise = 0;

    for (const item of cartLines) {
      let variant = null;
      let product = null;

      // Try checking Supabase variant
      try {
        if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
          const supabase = createAdminClient() as any;
          const { data: vData } = await supabase
            .from('product_variants')
            .select('*, products(*)')
            .eq('id', item.variantId)
            .maybeSingle();

          if (vData) {
            variant = vData;
            product = vData.products;
          }
        }
      } catch {}

      if (!variant) {
        for (const p of SEED_PRODUCTS) {
          const v = p.variants.find((varItem) => varItem.id === item.variantId);
          if (v) {
            product = p;
            variant = v;
            break;
          }
        }
      }

      if (!variant || !product || !variant.is_active || variant.stock < item.qty) {
        failedLines.push({
          variantId: item.variantId,
          requested: item.qty,
          available: variant ? variant.stock : 0,
        });
      } else {
        subtotalPaise += variant.price_paise * item.qty;
        hydratedLines.push({
          id: `item_${Math.random().toString(36).substring(2, 9)}`,
          productId: product.id,
          variantId: variant.id,
          name_snapshot: product.name,
          variant_label_snapshot: variant.label,
          sku_snapshot: variant.sku,
          image_path_snapshot: product.thumbnail_url || null,
          qty: item.qty,
          unit_price_paise: variant.price_paise,
          net_quantity: variant.net_quantity ?? null,
          net_unit: variant.net_unit ?? null,
        });
      }
    }

    if (failedLines.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'STOCK_SHORTAGE',
            message: 'Some items in your cart are no longer available in the requested quantities.',
            failedLines,
          },
        },
        { status: 409 }
      );
    }

    // Find address
    let chosenAddress: any = null;
    try {
      if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
        const supabase = createAdminClient() as any;
        const { data: addr } = await supabase
          .from('addresses')
          .select('*')
          .eq('id', parsed.data.addressId)
          .eq('user_id', session.userId)
          .maybeSingle();

        if (addr) chosenAddress = addr;
      }
    } catch {}

    if (!chosenAddress) {
      const addresses = memoryAddresses.get(session.userId) || [];
      chosenAddress = addresses.find((a) => a.id === parsed.data.addressId);
    }

    if (!chosenAddress) {
      return NextResponse.json(
        { ok: false, error: { code: 'INVALID_ADDRESS', message: 'Delivery address not found.' } },
        { status: 400 }
      );
    }

    const isCod = parsed.data.paymentMethod === 'COD';
    const serviceability = await checkShadowfaxServiceability(chosenAddress.pincode);
    if (!serviceability.serviceable) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'NOT_SERVICEABLE',
            message: serviceability.message,
          },
        },
        { status: 400 }
      );
    }

    if (isCod && !serviceability.cod) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'COD_NOT_AVAILABLE',
            message: `Cash on Delivery is not available for pincode ${chosenAddress.pincode}.`,
          },
        },
        { status: 400 }
      );
    }

    const weightKg = estimateCartWeightKg(
      hydratedLines.map((it) => ({
        qty: it.qty,
        net_quantity: it.net_quantity,
        net_unit: it.net_unit,
        variant_label: it.variant_label_snapshot,
      }))
    );

    const [deliveryQuote, shippingSettings] = await Promise.all([
      calculateShadowfaxDeliveryQuote({
        destinationPincode: chosenAddress.pincode,
        weightKg,
        estimatedDaysHint: serviceability.estimatedDays,
      }),
      getShippingSettings(),
    ]);
    const effectiveFee = resolveEffectiveHandlingFee({
      quotedHandlingFeePaise: deliveryQuote.handlingFeePaise,
      subtotalPaise,
      settings: shippingSettings,
    });
    const handlingFeePaise = effectiveFee.handlingFeePaise;
    const totalPaise = subtotalPaise + handlingFeePaise;

    const initialOrderStatus = isCod ? 'CONFIRMED' : 'PENDING_PAYMENT';

    const addressSnapshot = {
      name: chosenAddress.name,
      phone: chosenAddress.phone,
      line1: chosenAddress.line1,
      line2: chosenAddress.line2 || null,
      landmark: chosenAddress.landmark || null,
      city: chosenAddress.city,
      state: chosenAddress.state,
      pincode: chosenAddress.pincode,
      latitude: Number(chosenAddress.latitude),
      longitude: Number(chosenAddress.longitude),
      delivery_quote: {
        pickup_pincode: deliveryQuote.pickupPincode,
        destination_pincode: deliveryQuote.destinationPincode,
        weight_kg: deliveryQuote.weightKg,
        zone: deliveryQuote.zone,
        shipping_rate_paise: effectiveFee.waived ? 0 : deliveryQuote.shippingRatePaise,
        gst_paise: effectiveFee.waived ? 0 : deliveryQuote.gstPaise,
        handling_fee_paise: handlingFeePaise,
        quoted_handling_fee_paise: deliveryQuote.handlingFeePaise,
        waived: effectiveFee.waived,
        waived_reason: effectiveFee.reason,
        estimated_days: deliveryQuote.estimatedDays,
        mode: deliveryQuote.mode,
      },
    };

    // 3. Create Order in Supabase if connected
    try {
      if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
        const supabase = createAdminClient() as any;

        const { data: createdOrder, error: ordErr } = await supabase
          .from('orders')
          .insert({
            user_id: session.userId,
            address_snapshot: addressSnapshot,
            notify_phone: session.phone,
            notify_email: parsed.data.email || session.email || null,
            subtotal_paise: subtotalPaise,
            discount_paise: 0,
            total_paise: totalPaise,
            payment_method: parsed.data.paymentMethod,
            payment_status: 'PENDING',
            order_status: initialOrderStatus,
          })
          .select()
          .single();

        if (!ordErr && createdOrder) {
          // Insert order items
          const orderItemsPayload = hydratedLines.map((it) => ({
            order_id: createdOrder.id,
            product_id: it.productId,
            variant_id: it.variantId,
            name_snapshot: it.name_snapshot,
            variant_label_snapshot: it.variant_label_snapshot,
            sku_snapshot: it.sku_snapshot,
            image_path_snapshot: it.image_path_snapshot,
            qty: it.qty,
            unit_price_paise: it.unit_price_paise,
          }));

          const { error: itemErr } = await supabase.from('order_items').insert(orderItemsPayload);
          if (itemErr) {
            console.error('Failed to insert order items into Supabase:', itemErr);
          }

          const orderWithItems = {
            ...createdOrder,
            handling_fee_paise: handlingFeePaise,
            delivery_quote: addressSnapshot.delivery_quote,
            payment_method: parsed.data.paymentMethod,
            items: hydratedLines,
          };

          if (isCod) {
            await finalizeOrderConfirmation({
              order: orderWithItems,
              userId: session.userId,
              paymentMethod: 'COD',
              paymentStatus: 'PENDING',
              paymentNote: 'Order confirmed via Cash on Delivery (COD). Payment to be collected on delivery.',
              skipOrderUpdateInSupabase: true,
            });
          }

          return NextResponse.json({
            ok: true,
            order: orderWithItems,
          });
        }
      }
    } catch (err) {
      console.warn('Supabase order insert error, using memory:', err);
    }

    // Memory fallback
    const orderNumber = `BZ-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${String(orderSeq++).padStart(4, '0')}`;
    const orderId = `ord_${Math.random().toString(36).substring(2, 10)}`;

    const newOrder: MemoryOrder = {
      id: orderId,
      order_number: orderNumber,
      user_id: session.userId,
      address_snapshot: addressSnapshot,
      notify_phone: session.phone,
      notify_email: parsed.data.email || session.email || null,
      subtotal_paise: subtotalPaise,
      handling_fee_paise: handlingFeePaise,
      discount_paise: 0,
      total_paise: totalPaise,
      payment_method: parsed.data.paymentMethod,
      payment_status: 'PENDING',
      order_status: initialOrderStatus,
      items: hydratedLines,
      status_history: isCod
        ? []
        : [
            {
              status: 'PENDING_PAYMENT',
              note: 'Order created, awaiting payment authorization.',
              created_at: new Date().toISOString(),
            },
          ],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const userOrders = memoryOrders.get(session.userId) || [];
    userOrders.unshift(newOrder);
    memoryOrders.set(session.userId, userOrders);

    if (isCod) {
      await finalizeOrderConfirmation({
        order: newOrder,
        userId: session.userId,
        paymentMethod: 'COD',
        paymentStatus: 'PENDING',
        paymentNote: 'Order confirmed via Cash on Delivery (COD). Payment to be collected on delivery.',
        skipOrderUpdateInSupabase: true,
      });
    }

    return NextResponse.json({
      ok: true,
      order: newOrder,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { code: 'SERVER_ERROR', message: err.message } },
      { status: 500 }
    );
  }
}
