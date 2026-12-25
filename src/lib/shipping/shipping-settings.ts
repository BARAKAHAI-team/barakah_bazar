import { createAdminClient } from '@/lib/supabase/admin';
import { createPublicClient } from '@/lib/supabase/public';
import {
  DEFAULT_SHIPPING_SETTINGS,
  normalizeShippingSettings,
  resolveEffectiveHandlingFee,
  SHIPPING_SETTING_KEY,
  type ShippingSettings,
} from './shipping-fee';

export {
  DEFAULT_SHIPPING_SETTINGS,
  normalizeShippingSettings,
  resolveEffectiveHandlingFee,
  SHIPPING_SETTING_KEY,
  type ShippingSettings,
};

const globalForShipping = globalThis as typeof globalThis & {
  __barakahShippingSettings?: ShippingSettings;
};

export async function getShippingSettings(): Promise<ShippingSettings> {
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
      const supabase = process.env.SUPABASE_SERVICE_ROLE_KEY
        ? (createAdminClient() as any)
        : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
        ? (createPublicClient() as any)
        : null;

      if (supabase) {
        const { data, error } = await supabase
          .from('site_settings')
          .select('value, updated_at')
          .eq('key', SHIPPING_SETTING_KEY)
          .maybeSingle();

        if (!error && data?.value && typeof data.value === 'object') {
          const normalized = normalizeShippingSettings({
            ...data.value,
            updatedAt: data.value.updatedAt || data.updated_at,
          });
          globalForShipping.__barakahShippingSettings = normalized;
          return normalized;
        }
      }
    }
  } catch (err) {
    console.warn('Could not fetch shipping settings from Supabase:', err);
  }

  return globalForShipping.__barakahShippingSettings
    ? { ...globalForShipping.__barakahShippingSettings }
    : { ...DEFAULT_SHIPPING_SETTINGS };
}

export async function updateShippingSettings(
  updates: Partial<ShippingSettings>
): Promise<ShippingSettings> {
  const current = await getShippingSettings();
  const now = new Date().toISOString();
  const next = normalizeShippingSettings({
    ...current,
    ...updates,
    updatedAt: now,
  });

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    globalForShipping.__barakahShippingSettings = next;
    return next;
  }

  const supabase = createAdminClient() as any;
  const { error } = await supabase
    .from('site_settings')
    .upsert(
      {
        key: SHIPPING_SETTING_KEY,
        value: next,
        updated_at: now,
      },
      { onConflict: 'key' }
    );

  if (error) {
    throw new Error(error.message || 'Failed to save shipping settings');
  }

  globalForShipping.__barakahShippingSettings = next;
  return next;
}
