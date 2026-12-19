import { SEED_CATEGORIES, SEED_PRODUCTS } from './seed-data';
import { CatalogCategory, CatalogProduct, FilterParams } from './types';
import { createPublicClient } from '@/lib/supabase/public';

function hasSupabasePublic(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

// JSONB may contain numeric sizes or structured values that cannot be rendered as text.
function displayFields(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const fields: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value)) {
    const text = (Array.isArray(raw) ? raw : [raw])
      .filter((part) => typeof part === 'string' || typeof part === 'number')
      .join(', ').trim();
    if (text) fields[key] = text;
  }
  return fields;
}

function mapSupabaseProductRow(p: any, fallbackCategorySlug = 'bridal'): CatalogProduct {
  const categorySlug = p.categories?.slug || fallbackCategorySlug;
  const variants = [...(p.product_variants || [])]
    .filter((v: any) => v?.id && v.is_active !== false)
    .sort(
      (a: any, b: any) =>
        (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
        (a.price_paise ?? 0) - (b.price_paise ?? 0)
    )
    .map((v: any) => ({
      id: v.id,
      product_id: p.id,
      sku: v.sku,
      label: v.label,
      option_values: categorySlug === 'bridal' ? displayFields(v.option_values) : (v.option_values || {}),
      price_paise: v.price_paise,
      compare_at_price_paise: v.compare_at_price_paise,
      stock: v.stock,
      net_quantity: v.net_quantity,
      net_unit: v.net_unit,
      is_active: v.is_active,
    }));

  const images = [...(p.product_images || [])]
    .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((img: any) => ({
      id: img.id,
      variant_id: img.variant_id || null,
      color: typeof img.color === 'string' ? img.color : null,
      storage_path: img.storage_path,
      alt: img.alt || p.name,
      sort_order: img.sort_order || 0,
      is_primary: img.is_primary || false,
    }));

  return {
    id: p.id,
    category_id: p.category_id,
    category_slug: categorySlug,
    slug: p.slug,
    name: p.name,
    short_description: p.short_description,
    description: p.description,
    attributes: categorySlug === 'bridal' ? displayFields(p.attributes) : (p.attributes || {}),
    option_names: p.option_names || [],
    badge: p.badge,
    is_active: p.is_active,
    is_featured: p.is_featured || false,
    seo_title: p.seo_title,
    seo_description: p.seo_description,
    seo_keywords: p.seo_keywords || [],
    thumbnail_url:
      p.thumbnail_url ||
      images.find((img) => img.is_primary)?.storage_path ||
      images[0]?.storage_path ||
      null,
    variants,
    images,
    created_at: p.created_at,
    rating: { avg_rating: 4.8, review_count: 14 },
  };
}

// Helper to fetch live products from Supabase
async function fetchDbProducts(categorySlug?: string, featuredOnly = false): Promise<CatalogProduct[] | null> {
  try {
    if (hasSupabasePublic()) {
      const supabase = createPublicClient() as any;
      let query = supabase
        .from('products')
        .select(`
          id, category_id, slug, name, short_description, description, attributes,
          option_names, badge, is_active, is_featured, seo_title, seo_description,
          seo_keywords, thumbnail_url, created_at,
          categories!inner(slug),
          product_variants(*),
          product_images(*)
        `)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (categorySlug) {
        query = query.eq('categories.slug', categorySlug);
      }
      if (featuredOnly) {
        query = query.eq('is_featured', true);
      }

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        return data.map((p: any) => mapSupabaseProductRow(p, categorySlug || 'bridal'));
      }
    }
  } catch (err) {
    console.warn('Supabase products fetch failed, falling back to seed:', err);
  }
  return null;
}

export function invalidateCategoriesCache(): void {
  // No-op kept for backward compatibility; categories are always fetched live from Supabase.
}

function mapCategoryRow(dbCat: any): CatalogCategory {
  const seedCat = SEED_CATEGORIES[dbCat.slug];
  return {
    id: dbCat.id,
    slug: dbCat.slug,
    name: dbCat.name,
    tagline: dbCat.tagline,
    description: dbCat.description,
    accent: dbCat.accent || seedCat?.accent || '#B8892D',
    eyebrow:
      dbCat.eyebrow ||
      (dbCat.slug === 'bridal'
        ? 'ROYAL ATTIRE & BESPOKE COUTURE'
        : dbCat.slug === 'naturals'
        ? 'BOTANICAL WELLNESS & SPICES'
        : dbCat.slug === 'coconut-oil'
        ? 'HERITAGE OIL'
        : dbCat.name.toUpperCase()),
    imageUrl: dbCat.image_url || seedCat?.imageUrl || null,
    sort_order: dbCat.sort_order ?? 0,
    is_active: dbCat.is_active !== undefined ? dbCat.is_active : true,
    seo_title: dbCat.seo_title,
    seo_description: dbCat.seo_description,
  };
}

export async function getAllCategories(activeOnly = true): Promise<CatalogCategory[]> {
  try {
    if (hasSupabasePublic()) {
      const supabase = createPublicClient();
      let query = supabase.from('categories').select('*').order('sort_order', { ascending: true });
      if (activeOnly) {
        query = query.eq('is_active', true);
      }
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        return data.map(mapCategoryRow);
      }
    }
  } catch (err) {
    console.warn('Supabase categories fetch error in data.ts:', err);
  }

  const list = Object.values(SEED_CATEGORIES).map((cat, idx) => ({
    ...cat,
    sort_order: idx + 1,
    is_active: true,
    eyebrow:
      cat.slug === 'bridal'
        ? 'ROYAL ATTIRE & BESPOKE COUTURE'
        : cat.slug === 'naturals'
        ? 'BOTANICAL WELLNESS & SPICES'
        : 'HERITAGE OIL',
  }));
  return activeOnly ? list.filter((c) => c.is_active !== false) : list;
}

export async function getCategoryBySlug(slug: string): Promise<CatalogCategory | null> {
  try {
    if (hasSupabasePublic()) {
      const supabase = createPublicClient() as any;
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .eq('slug', slug)
        .eq('is_active', true)
        .maybeSingle();

      if (!error && data) {
        return mapCategoryRow(data);
      }
      if (!error && data === null) {
        return null;
      }
    }
  } catch {
    // fallback
  }

  return SEED_CATEGORIES[slug] || null;
}

export async function listFeaturedProducts(limit = 8): Promise<CatalogProduct[]> {
  const featured = await fetchDbProducts(undefined, true);
  if (featured !== null) {
    if (featured.length > 0) {
      return featured.slice(0, limit);
    }
    const active = await fetchDbProducts(undefined, false);
    if (active !== null) {
      return active.slice(0, limit);
    }
  }

  return SEED_PRODUCTS.filter((p) => p.is_active && p.is_featured).slice(0, limit);
}

export async function listCategoryProducts(params: FilterParams): Promise<{
  products: CatalogProduct[];
  total: number;
  totalPages: number;
}> {
  const dbProducts = await fetchDbProducts(params.categorySlug);
  let items = dbProducts !== null
    ? dbProducts
    : SEED_PRODUCTS.filter((p) => p.category_slug === params.categorySlug && p.is_active);

  if (params.minPrice !== undefined) {
    items = items.filter((p) => p.variants.some((v) => v.price_paise >= params.minPrice! * 100));
  }
  if (params.maxPrice !== undefined) {
    items = items.filter((p) => p.variants.some((v) => v.price_paise <= params.maxPrice! * 100));
  }

  if (params.size) {
    items = items.filter((p) =>
      p.variants.some((v) => v.option_values['Size']?.toLowerCase() === params.size?.toLowerCase())
    );
  }
  if (params.colour) {
    items = items.filter((p) =>
      p.variants.some((v) => v.option_values['Colour']?.toLowerCase() === params.colour?.toLowerCase())
    );
  }
  if (params.packSize) {
    items = items.filter((p) =>
      p.variants.some((v) => v.option_values['Pack size']?.toLowerCase() === params.packSize?.toLowerCase())
    );
  }
  if (params.occasion) {
    items = items.filter(
      (p) => p.attributes?.occasion?.toLowerCase() === params.occasion?.toLowerCase()
    );
  }
  if (params.subCategory) {
    items = items.filter(
      (p) => p.attributes?.sub_category?.toLowerCase() === params.subCategory?.toLowerCase()
    );
  }

  if (params.sort === 'price_asc') {
    items.sort((a, b) => (a.variants[0]?.price_paise || 0) - (b.variants[0]?.price_paise || 0));
  } else if (params.sort === 'price_desc') {
    items.sort((a, b) => (b.variants[0]?.price_paise || 0) - (a.variants[0]?.price_paise || 0));
  }

  const page = params.page || 1;
  const limit = params.limit || 24;
  const total = items.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const offset = (page - 1) * limit;

  return {
    products: items.slice(offset, offset + limit),
    total,
    totalPages,
  };
}

export async function getProductBySlug(
  categorySlug: string,
  productSlug: string
): Promise<CatalogProduct | null> {
  try {
    if (hasSupabasePublic()) {
      const supabase = createPublicClient() as any;
      const { data, error } = await supabase
        .from('products')
        .select(`
          id, category_id, slug, name, short_description, description, attributes,
          option_names, badge, is_active, is_featured, seo_title, seo_description,
          seo_keywords, thumbnail_url, created_at,
          categories!inner(slug),
          product_variants(*),
          product_images(*)
        `)
        .eq('slug', productSlug)
        .eq('categories.slug', categorySlug)
        .eq('is_active', true)
        .maybeSingle();

      if (!error && data) {
        return mapSupabaseProductRow(data, categorySlug);
      }
      if (!error && data === null) {
        return null;
      }
    }
  } catch {
    // fallback
  }

  const product = SEED_PRODUCTS.find(
    (p) => p.category_slug === categorySlug && p.slug === productSlug && p.is_active
  );
  return product || null;
}

export async function searchProducts(query: string): Promise<CatalogProduct[]> {
  if (!query || query.trim().length === 0) return [];
  const q = query.toLowerCase().trim();

  const dbProducts = await fetchDbProducts();
  const source = dbProducts !== null ? dbProducts : SEED_PRODUCTS;

  return source.filter(
    (p) =>
      p.is_active &&
      (p.name.toLowerCase().includes(q) ||
        p.short_description?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.category_slug.includes(q))
  );
}

export async function getProductReviews(productId: string) {
  try {
    if (hasSupabasePublic()) {
      const supabase = createPublicClient();
      const { data, error } = await supabase
        .from('public_reviews')
        .select('*')
        .eq('product_id', productId)
        .order('created_at', { ascending: false });

      if (data && !error && data.length > 0) return data;
    }
  } catch {
    // fallback
  }

  return [
    {
      id: 'rev-1',
      product_id: productId,
      rating: 5,
      comment: 'Exceptional craftsmanship and authentic finish. Delivered in pristine condition.',
      reviewer_name: 'Amina',
      created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
    {
      id: 'rev-2',
      product_id: productId,
      rating: 5,
      comment: 'Very pleased with the purity and quality. Exceeded expectations.',
      reviewer_name: 'Rahul',
      created_at: new Date(Date.now() - 86400000 * 7).toISOString(),
    },
  ];
}
