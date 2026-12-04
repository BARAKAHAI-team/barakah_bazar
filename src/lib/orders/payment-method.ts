export type OrderPaymentMethod = 'RAZORPAY' | 'COD';

export function resolveOrderPaymentMethod(
  order: { payment_method?: string | null; payment_status?: string | null },
  payment?: { method?: string | null; razorpay_order_id?: string | null } | null
): OrderPaymentMethod {
  const explicit = String(order.payment_method || payment?.method || '').toUpperCase();
  if (explicit === 'COD') return 'COD';
  if (String(payment?.razorpay_order_id || '').startsWith('cod_')) return 'COD';
  return 'RAZORPAY';
}
