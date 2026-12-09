import { createAdminClient } from '@/lib/supabase/admin';
import { createPublicClient } from '@/lib/supabase/public';
import {
  COLLECTIONS_DISPLAY_SETTING_KEY,
  CategoryImageFit,
  CategoryImagePosition,
  CollectionsDisplaySettings,
  DEFAULT_COLLECTIONS_DISPLAY,
  normalizeCollectionsDisplay,
} from './collections-display-shared';

export * from './collections-display-shared';

export async function getCollectionsDisplaySettings(): Promise<CollectionsDisplaySettings> {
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
          .eq('key', COLLECTIONS_DISPLAY_SETTING_KEY)
          .maybeSingle();

        if (!error && data?.value && typeof data.value === 'object') {
          return normalizeCollectionsDisplay({
            ...data.value,
            updatedAt: data.value.updatedAt || data.updated_at,
          });
        }
      }
    }
  } catch (err) {
    console.warn('Could not fetch collections display settings from Supabase:', err);
  }

  return { ...DEFAULT_COLLECTIONS_DISPLAY, bySlug: {} };
}

export async function updateCollectionsDisplaySettings(
  updates: Partial<CollectionsDisplaySettings> & {
    slugPref?: { slug: string; imageFit: CategoryImageFit; imagePosition: CategoryImagePosition };
    removeSlugPref?: string;
  }
): Promise<CollectionsDisplaySettings> {
  const current = await getCollectionsDisplaySettings();
  const nextBySlug = { ...current.bySlug };

  if (updates.bySlug && typeof updates.bySlug === 'object') {
    Object.assign(nextBySlug, updates.bySlug);
  }
  if (updates.slugPref?.slug) {
    nextBySlug[updates.slugPref.slug] = {
      imageFit: updates.slugPref.imageFit,
      imagePosition: updates.slugPref.imagePosition,
    };
  }
  if (updates.removeSlugPref) {
    delete nextBySlug[updates.removeSlugPref];
  }

  const now = new Date().toISOString();
  const merged = normalizeCollectionsDisplay({
    ...current,
    ...updates,
    bySlug: nextBySlug,
    updatedAt: now,
  });

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    throw new Error('Supabase service credentials are required to persist collection display settings.');
  }

  const supabase = createAdminClient() as any;
  const { error } = await supabase
    .from('site_settings')
    .upsert(
      {
        key: COLLECTIONS_DISPLAY_SETTING_KEY,
        value: merged,
        updated_at: now,
      },
      { onConflict: 'key' }
    );

  if (error) {
    throw new Error(error.message || 'Failed to save collections display settings');
  }

  return merged;
}
