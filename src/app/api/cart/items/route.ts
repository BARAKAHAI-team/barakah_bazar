import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { memoryCart } from '../route';
import { SEED_PRODUCTS } from '@/lib/catalog/seed-data';
import { createAdminClient } from '@/lib/supabase/admin';

const seedVariants = new Map(
  SEED_PRODUCTS.flatMap((product) => product.variants.map((variant) => [variant.id, variant] as const))
);

const addItemSchema = z
  .object({
    variantId: z.string().optional(),
    variant_id: z.string().optional(),
    qty: z.number().int().positive().optional(),
    quantity: z.number().int().positive().optional(),
  })
  .refine((data) => Boolean(data.variantId || data.variant_id), {
    message: 'Valid variantId or variant_id required.',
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
      { ok: false, error: { code: 'UNAUTHORIZED', message: 'Login required to add to cart.' } },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const parsed = addItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: 'INVALID_INPUT', message: 'Valid variantId and positive qty required.' } },
        { status: 400 }
      );
    }

    const variantId = (parsed.data.variantId || parsed.data.variant_id) as string;
    const qty = parsed.data.qty ?? parsed.data.quantity ?? 1;

    // Seed IDs are local. For live items, overlap the two reads and reuse
    // the cart snapshot for the badge instead of querying again after writing.
    const targetVariant = seedVariants.get(variantId);
    if (process.env.SUPABASE_SERVICE_ROLE_KEY && !targetVariant) {
      const supabase = createAdminClient();
      for (let attempt = 0; attempt < 2; attempt++) {
        const [product, cart] = await Promise.all([
          supabase.from('product_variants').select('id, stock, is_active')
            .eq('id', variantId).maybeSingle(),
          supabase.from('cart_items').select('id, variant_id, qty')
            .eq('user_id', session.userId),
        ]);
        if (product.error || cart.error) throw new Error('Could not load cart or stock.');
        const variant = product.data;
        if (!variant?.is_active) {
          return NextResponse.json(
            { ok: false, error: { code: 'NOT_FOUND', message: 'Item is currently unavailable.' } },
            { status: 404 }
          );
        }

        const existing = cart.data.find((item) => item.variant_id === variant.id);
        const newQty = (existing?.qty ?? 0) + qty;
        if (newQty > variant.stock) {
          return NextResponse.json(
            {
              ok: false,
              error: {
                code: 'INSUFFICIENT_STOCK',
                message: `Only ${variant.stock} units available in stock.`,
              },
            },
            { status: 400 }
          );
        }

        // Retry a concurrent insert or quantity change once, rechecking stock.
        const write = existing
          ? await supabase.from('cart_items').update({ qty: newQty })
              .eq('id', existing.id).eq('user_id', session.userId).eq('qty', existing.qty).select('id')
          : await supabase.from('cart_items')
              .insert({ user_id: session.userId, variant_id: variant.id, qty }).select('id');
        if (!existing && write.error?.code === '23505') continue;
        if (write.error) throw new Error('Unable to save this cart item.');
        if (!write.data.length) continue;

        return NextResponse.json({
          ok: true,
          message: 'Added to cart.',
          totalItems: cart.data.reduce((total, item) => total + item.qty, qty),
        });
      }
      return NextResponse.json(
        { ok: false, error: { code: 'CART_CHANGED', message: 'Your cart changed. Please try again.' } },
        { status: 409 }
      );
    }

    // Local catalog
    if (!targetVariant || !targetVariant.is_active) {
      return NextResponse.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Item is currently unavailable.' } },
        { status: 404 }
      );
    }

    const currentItems = memoryCart.get(session.userId) || [];
    const existingIndex = currentItems.findIndex((it) => it.variantId === variantId);

    const existingQty = existingIndex >= 0 ? currentItems[existingIndex].qty : 0;
    const newQty = existingQty + qty;

    if (newQty > targetVariant.stock) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: 'INSUFFICIENT_STOCK',
            message: `Only ${targetVariant.stock} units available in stock.`,
          },
        },
        { status: 400 }
      );
    }

    if (existingIndex >= 0) {
      currentItems[existingIndex].qty = newQty;
    } else {
      currentItems.push({
        id: `cart_${Math.random().toString(36).substring(2, 9)}`,
        userId: session.userId,
        variantId,
        qty,
        createdAt: new Date().toISOString(),
      });
    }

    memoryCart.set(session.userId, currentItems);

    return NextResponse.json({
      ok: true,
      message: 'Added to cart.',
      totalItems: currentItems.reduce((acc, it) => acc + it.qty, 0),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: { code: 'SERVER_ERROR', message: err instanceof Error ? err.message : 'Unable to add item.' } },
      { status: 500 }
    );
  }
}
