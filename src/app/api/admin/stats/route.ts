import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { inMemoryOrders } from '../orders/route';
import { inMemoryUsers } from '../users/route';
import { getAllAdminProducts } from '@/lib/catalog/admin-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    let totalRevenuePaise = 0;
    let ordersCount = 0;
    let pendingFulfillments = 0;
    let customersCount = 0;
    let productsCount = 0;
    let recentOrders: any[] = [];
    let loadedOrdersFromDb = false;
    let loadedUsersFromDb = false;

    const prods = await getAllAdminProducts();
    productsCount = prods.length;

    if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      try {
        const supabase = createAdminClient();

        const [{ data: dbOrders, error: ordersErr }, { count: userCount, error: usersErr }] =
          await Promise.all([
            supabase
              .from('orders')
              .select('id, order_number, total_paise, order_status, payment_status, created_at, address_snapshot')
              .order('created_at', { ascending: false }),
            supabase.from('profiles').select('*', { count: 'exact', head: true }),
          ]);

        if (!ordersErr && Array.isArray(dbOrders)) {
          loadedOrdersFromDb = true;
          ordersCount = dbOrders.length;
          recentOrders = dbOrders.slice(0, 5).map((o: any) => ({
            id: o.id,
            order_number: o.order_number,
            customer_name: o.address_snapshot?.name || 'Customer',
            total_paise: o.total_paise,
            order_status: o.order_status,
            payment_status: o.payment_status,
            created_at: o.created_at,
          }));

          dbOrders.forEach((o: any) => {
            if (o.payment_status === 'PAID') {
              totalRevenuePaise += o.total_paise || 0;
            }
            if (['CONFIRMED', 'PROCESSING', 'PENDING_PAYMENT'].includes(o.order_status)) {
              pendingFulfillments += 1;
            }
          });
        }

        if (!usersErr && typeof userCount === 'number') {
          loadedUsersFromDb = true;
          customersCount = userCount;
        }
      } catch (err) {
        console.warn('Supabase stats fallback to memory:', err);
      }
    }

    // Only use in-memory fallback when Supabase is actually disconnected / failed
    if (!loadedOrdersFromDb) {
      ordersCount = inMemoryOrders.length;
      recentOrders = inMemoryOrders.slice(0, 5).map((o) => ({
        id: o.id,
        order_number: o.order_number,
        customer_name: o.customer_name,
        total_paise: o.total_paise,
        order_status: o.order_status,
        payment_status: o.payment_status,
        created_at: o.created_at,
      }));
      inMemoryOrders.forEach((o) => {
        if (o.payment_status === 'PAID') totalRevenuePaise += o.total_paise;
        if (['CONFIRMED', 'PROCESSING'].includes(o.order_status)) pendingFulfillments += 1;
      });
    }

    if (!loadedUsersFromDb) {
      customersCount = inMemoryUsers.length;
    }

    return NextResponse.json(
      {
        ok: true,
        stats: {
          totalRevenueRupees: Math.round(totalRevenuePaise / 100),
          ordersCount,
          pendingFulfillments,
          customersCount,
          productsCount,
          recentOrders,
        },
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { code: 'STATS_ERROR', message: err.message || 'Failed to aggregate stats' } },
      { status: 500 }
    );
  }
}
