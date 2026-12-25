import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { clientStore } from '@/lib/store';
import {
  addToCartOptimistic,
  resetOptimisticCartStateForTests,
} from './add-to-cart-optimistic';

describe('addToCartOptimistic', () => {
  beforeEach(() => {
    resetOptimisticCartStateForTests();
    clientStore.setAuth(true, 'Test User');
    clientStore.setCartCount(2);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('increments cartCount optimistically before fetch resolves and reconciles server total', async () => {
    const toast = vi.fn();
    const onOptimisticApplied = vi.fn();

    let resolveFetch!: (val: Response) => void;
    const pendingFetch = new Promise<Response>((res) => {
      resolveFetch = res;
    });
    vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(pendingFetch);

    const promise = addToCartOptimistic({
      productId: 'p1',
      productName: 'Test Dress',
      variantId: 'v1',
      qty: 1,
      redirectPath: '/bridal/test-dress',
      toast,
      onOptimisticApplied,
    });

    // Immediately updated before network resolves
    expect(clientStore.cartCount).toBe(3);
    expect(onOptimisticApplied).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('Added "Test Dress" to your bag', 'success');

    resolveFetch(
      new Response(JSON.stringify({ ok: true, totalItems: 4 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const ok = await promise;
    expect(ok).toBe(true);
    expect(clientStore.cartCount).toBe(4);
  });

  it('rolls back cartCount and notifies error if server rejects add-to-cart', async () => {
    const toast = vi.fn();
    const onRollback = vi.fn();

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ok: false, error: { message: 'Only 1 unit available in stock.' } }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const ok = await addToCartOptimistic({
      productId: 'p1',
      productName: 'Oil 500ml',
      variantId: 'v1',
      qty: 2,
      redirectPath: '/coconut-oil/oil-500ml',
      toast,
      onRollback,
    });

    expect(ok).toBe(false);
    expect(clientStore.cartCount).toBe(2);
    expect(onRollback).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenLastCalledWith('Only 1 unit available in stock.', 'error');
  });
});
