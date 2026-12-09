import { createAdminClient } from '@/lib/supabase/admin';

export interface ShipmentCheckpoint {
  status: string;
  location: string;
  note: string;
  timestamp: string;
}

export interface ShipmentRecord {
  orderId: string;
  orderNumber: string;
  courier: 'Shadowfax';
  awbNumber: string;
  trackingUrl: string;
  status: 'MANIFESTED' | 'PICKED_UP' | 'IN_TRANSIT' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
  estimatedDelivery: string;
  dispatchedAt: string;
  mode: 'LIVE' | 'SANDBOX';
  checkpoints: ShipmentCheckpoint[];
}

const fallbackShipments = new Map<string, ShipmentRecord>();

function mapDbRowToShipment(row: any): ShipmentRecord | null {
  if (!row || row.provider !== 'shadowfax') return null;
  const payload = row.raw_payload && typeof row.raw_payload === 'object' ? row.raw_payload : {};
  const awb = row.provider_order_id || payload.awbNumber;
  if (!awb) return null;

  return {
    orderId: row.order_id,
    orderNumber: payload.orderNumber || '',
    courier: 'Shadowfax',
    awbNumber: awb,
    trackingUrl: row.tracking_url || `https://tracker.shadowfax.in/?awb=${encodeURIComponent(awb)}`,
    status: (row.status || payload.status || 'MANIFESTED') as ShipmentRecord['status'],
    estimatedDelivery: payload.estimatedDelivery || row.updated_at || row.created_at,
    dispatchedAt: payload.dispatchedAt || row.created_at,
    mode: payload.mode === 'LIVE' ? 'LIVE' : 'SANDBOX',
    checkpoints: Array.isArray(payload.checkpoints) ? payload.checkpoints : [],
  };
}

export async function getShipmentByOrderId(orderId: string): Promise<ShipmentRecord | null> {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const supabase = createAdminClient() as any;
      const { data, error } = await supabase
        .from('shipments')
        .select('*')
        .eq('order_id', orderId)
        .maybeSingle();

      if (!error && data) {
        return mapDbRowToShipment(data);
      }
    } catch (err) {
      console.warn('Supabase getShipmentByOrderId warning:', err);
    }
  }

  return fallbackShipments.get(orderId) || null;
}

export async function getShipmentsByOrderIds(orderIds: string[]): Promise<Map<string, ShipmentRecord>> {
  const result = new Map<string, ShipmentRecord>();
  if (!orderIds || orderIds.length === 0) return result;

  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const supabase = createAdminClient() as any;
      const { data, error } = await supabase
        .from('shipments')
        .select('*')
        .in('order_id', orderIds)
        .eq('provider', 'shadowfax');

      if (!error && Array.isArray(data)) {
        for (const row of data) {
          const mapped = mapDbRowToShipment(row);
          if (mapped) {
            result.set(mapped.orderId, mapped);
          }
        }
        return result;
      }
    } catch (err) {
      console.warn('Supabase getShipmentsByOrderIds warning:', err);
    }
  }

  for (const id of orderIds) {
    const item = fallbackShipments.get(id);
    if (item) result.set(id, item);
  }
  return result;
}

export async function getShipmentByAwb(awbNumber: string): Promise<ShipmentRecord | null> {
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const supabase = createAdminClient() as any;
      const { data, error } = await supabase
        .from('shipments')
        .select('*')
        .eq('provider_order_id', awbNumber)
        .maybeSingle();

      if (!error && data) {
        return mapDbRowToShipment(data);
      }
    } catch (err) {
      console.warn('Supabase getShipmentByAwb warning:', err);
    }
  }

  for (const s of fallbackShipments.values()) {
    if (s.awbNumber === awbNumber) return s;
  }
  return null;
}

export async function saveShipment(record: ShipmentRecord): Promise<ShipmentRecord> {
  fallbackShipments.set(record.orderId, record);

  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const supabase = createAdminClient() as any;
      const { error } = await supabase.from('shipments').upsert(
        {
          order_id: record.orderId,
          provider: 'shadowfax',
          provider_order_id: record.awbNumber,
          tracking_url: record.trackingUrl,
          status: record.status,
          last_error: null,
          raw_payload: {
            orderNumber: record.orderNumber,
            courier: record.courier,
            awbNumber: record.awbNumber,
            estimatedDelivery: record.estimatedDelivery,
            dispatchedAt: record.dispatchedAt,
            mode: record.mode,
            checkpoints: record.checkpoints,
          },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'order_id' }
      );
      if (error) {
        console.warn('Supabase saveShipment warning:', error.message);
      }
    } catch (err) {
      console.warn('Supabase saveShipment error:', err);
    }
  }

  return record;
}
