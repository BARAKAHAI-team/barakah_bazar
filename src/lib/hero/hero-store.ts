import { createAdminClient } from '@/lib/supabase/admin';
import { createPublicClient } from '@/lib/supabase/public';
import { HeroSettings, DEFAULT_HERO_SETTINGS } from './types';

export type { HeroSettings };
export { DEFAULT_HERO_SETTINGS };

export async function getHeroSettings(): Promise<HeroSettings> {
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
          .eq('key', 'hero')
          .maybeSingle();

        if (!error && data?.value && typeof data.value === 'object') {
          return {
            ...DEFAULT_HERO_SETTINGS,
            ...data.value,
            updatedAt: data.value.updatedAt || data.updated_at || DEFAULT_HERO_SETTINGS.updatedAt,
          };
        }
      }
    }
  } catch (err) {
    console.warn('Could not fetch hero settings from Supabase, falling back to defaults:', err);
  }

  return { ...DEFAULT_HERO_SETTINGS };
}

export async function updateHeroSettings(updates: Partial<HeroSettings>): Promise<HeroSettings> {
  const current = await getHeroSettings();
  const now = new Date().toISOString();
  const updated: HeroSettings = {
    ...current,
    ...updates,
    updatedAt: now,
  };

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    throw new Error('Supabase credentials are required to persist hero settings.');
  }

  const supabase = createAdminClient() as any;
  const { error } = await supabase
    .from('site_settings')
    .upsert(
      {
        key: 'hero',
        value: updated,
        updated_at: now,
      },
      { onConflict: 'key' }
    );

  if (error) {
    throw new Error(error.message || 'Failed to save hero settings in Supabase');
  }

  return updated;
}
