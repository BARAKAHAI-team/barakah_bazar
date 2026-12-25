'use client';

import { clientStore } from '@/lib/store';
import {
  clearClientAuthHint,
  isUserLoggedIn,
  redirectToLogin,
} from '@/lib/auth/require-login';

export type ToastFn = (msg: string, type?: 'success' | 'error' | 'info') => void;

export interface OptimisticCartParams {
  productId?: string;
  productName?: string;
  variantId: string;
  qty?: number;
  redirectPath: string;
  toast: ToastFn;
  loginMessage?: string;
  successMessage?: string;
  onOptimisticApplied?: () => void;
  onRollback?: () => void;
  onServerConfirmed?: (totalItems: number) => void;
}

let inFlightRequests = 0;

/**
 * Performs an optimistic add-to-cart update so the navbar bag count, checkmark state,
 * and toast respond immediately, while reconciling or rolling back cleanly on server error.
 */
export async function addToCartOptimistic({
  productId,
  productName,
  variantId,
  qty = 1,
  redirectPath,
  toast,
  loginMessage = 'Please log in to add items to your cart.',
  successMessage,
  onOptimisticApplied,
  onRollback,
  onServerConfirmed,
}: OptimisticCartParams): Promise<boolean> {
  if (!isUserLoggedIn()) {
    redirectToLogin(
      {
        type: 'cart',
        ...(productId ? { productId } : {}),
        variantId,
        qty,
      },
      redirectPath,
      toast,
      loginMessage
    );
    return false;
  }

  inFlightRequests += 1;
  const optimisticCount = clientStore.cartCount + qty;
  clientStore.setCartCount(optimisticCount);
  clientStore.setAuth(true);
  onOptimisticApplied?.();

  toast(
    successMessage ||
      (productName ? `Added "${productName}" to your bag` : 'Added to bag!'),
    'success'
  );

  try {
    const res = await fetch('/api/cart/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        variantId,
        variant_id: variantId,
        qty,
        quantity: qty,
      }),
    });

    inFlightRequests = Math.max(0, inFlightRequests - 1);

    if (res.ok) {
      const data = await res.json().catch(() => null);
      const serverTotal = typeof data?.totalItems === 'number' ? data.totalItems : null;
      if (serverTotal !== null && inFlightRequests === 0) {
        clientStore.setCartCount(serverTotal);
      }
      if (serverTotal !== null) {
        onServerConfirmed?.(serverTotal);
      }
      return true;
    }

    // Roll back optimistic badge update on error / 401
    clientStore.setCartCount(Math.max(0, clientStore.cartCount - qty));
    onRollback?.();

    if (res.status === 401) {
      clearClientAuthHint();
      clientStore.setAuth(false);
      redirectToLogin(
        {
          type: 'cart',
          ...(productId ? { productId } : {}),
          variantId,
          qty,
        },
        redirectPath,
        toast,
        loginMessage
      );
      return false;
    }

    const err = await res.json().catch(() => null);
    toast(err?.error?.message || 'Could not add item to cart', 'error');
    return false;
  } catch {
    inFlightRequests = Math.max(0, inFlightRequests - 1);
    clientStore.setCartCount(Math.max(0, clientStore.cartCount - qty));
    onRollback?.();
    toast('Network error while adding to bag', 'error');
    return false;
  }
}

export function resetOptimisticCartStateForTests(): void {
  inFlightRequests = 0;
}
