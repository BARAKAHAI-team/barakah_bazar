import crypto from 'crypto';
import { SEED_CATEGORIES, SEED_PRODUCTS } from './seed-data';
import { CatalogProduct, CatalogCategory } from './types';
import { createAdminClient } from '@/lib/supabase/admin';

function hasSupabaseAdmin(): boolean {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL);
}

// Fallback stores used only when Supabase credentials are not configured
let inMemoryProducts: CatalogProduct[] = [...SEED_PRODUCTS];

export let inMemoryCategories: (CatalogCategory & { productCount?: number })[] = [
  {
    id: '33333333-3333-3333-3333-333333333333',
    slug: 'coconut-oil',
    name: 'Barakah Kerala Pure Coconut Oil',
    tagline: '100% pure & natural traditional cold-pressed Kerala coconut oil',
    description: 'Pure, unrefined coconut oil extracted from handpicked sun-dried Kerala copra for culinary, hair, and holistic wellness.',
    accent: '#8A641A',
    eyebrow: 'HERITAGE OIL',
    imageUrl: '/images/home/products/oil_500ml_a.jpg',
    sort_order: 1,
    is_active: true,
    seo_title: 'Kerala Pure Coconut Oil | 100% Pure, Cold-Pressed & Unrefined',
    seo_description: 'Traditional Kerala coconut oil, cold-pressed and pure in convenient 300ml, 500ml, and 1 Litre packs.',
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    slug: 'naturals',
    name: 'Barakah Naturals',
    tagline: 'Artisanal scented candles & single-origin natural spices',
    description: 'Handcrafted luxury soy candles, bespoke aromatic gifts, and organic spices sourced directly from agricultural growers.',
    accent: '#5B1730',
    eyebrow: 'BOTANICAL WELLNESS & SPICES',
    imageUrl: '/images/home/products/candle_rose_a.jpg',
    sort_order: 2,
    is_active: true,
    seo_title: 'Barakah Naturals | Luxury Scented Candles & Organic Spices',
    seo_description: 'Discover Barakah Naturals: artisanal soy wax candles, festive candle gift hampers, and single-origin Kerala spices.',
  },
  {
    id: '11111111-1111-1111-1111-111111111111',
    slug: 'bridal',
    name: 'Barakah Bridal Collections',
    tagline: 'Curated bridal couture, festive lehengas & embroidered suits',
    description: 'Exquisite bridal and festive ensembles crafted with intricate zari needlework, tilla embroidery, and rich royal silks.',
    accent: '#7A1A28',
    eyebrow: 'ROYAL ATTIRE & BESPOKE COUTURE',
    imageUrl: '/images/home/products/bridal_suit_a.jpg',
    sort_order: 3,
    is_active: true,
    seo_title: 'Barakah Bridal Collections | Royal Indian Festive & Wedding Wear',
    seo_description: 'Explore Barakah Bridal Collections: handcrafted bridal lehengas, festive suits, and heirloom wedding ensembles.',
  },
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function mapDbCategory(dbCat: any): CatalogCategory {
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
        : dbCat.name?.toUpperCase() || null),
    imageUrl: dbCat.image_url || seedCat?.imageUrl || null,
    sort_order: dbCat.sort_order ?? 0,
    is_active: dbCat.is_active !== undefined ? dbCat.is_active : true,
    seo_title: dbCat.seo_title,
    seo_description: dbCat.seo_description,
  };
}

function mapDbProduct(p: any): CatalogProduct {
  const variants = [...(p.product_variants || [])]
    .filter((v: any) => v.is_active !== false)
    .sort(
      (a: any, b: any) =>
        (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
        (a.price_paise ?? 0) - (b.price_paise ?? 0)
    );
  const images = [...(p.product_images || [])].sort(
    (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  );

  return {
    id: p.id,
    category_id: p.category_id,
    category_slug: p.categories?.slug || 'bridal',
    slug: p.slug,
    name: p.name,
    short_description: p.short_description,
    description: p.description,
    attributes: p.attributes || {},
    option_names: p.option_names || [],
    badge: p.badge,
    is_active: p.is_active,
    is_featured: p.is_featured || false,
    seo_title: p.seo_title,
    seo_description: p.seo_description,
    seo_keywords: p.seo_keywords || [],
    thumbnail_url:
      p.thumbnail_url ||
      images.find((img: any) => img.is_primary)?.storage_path ||
      images[0]?.storage_path ||
      null,
    variants,
    images,
    created_at: p.created_at,
    rating: { avg_rating: 4.8, review_count: 12 },
  };
}

export async function getAllAdminCategories() {
  if (hasSupabaseAdmin()) {
    const supabase = createAdminClient() as any;
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });

    if (!error && Array.isArray(data)) {
      const allProducts = await getAllAdminProducts();
      return data.map((dbCat: any) => {
        const mapped = mapDbCategory(dbCat);
        const count = allProducts.filter(
          (p: CatalogProduct) => p.category_slug === mapped.slug || p.category_id === mapped.id
        ).length;
        return { ...mapped, productCount: count };
      });
    }
  }

  const allProducts = await getAllAdminProducts();
  const result = inMemoryCategories.map((cat) => ({
    ...cat,
    productCount: allProducts.filter(
      (p: CatalogProduct) => p.category_slug === cat.slug || p.category_id === cat.id
    ).length,
  }));
  result.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  return result;
}

export async function getAdminCategoryById(idOrSlug: string): Promise<CatalogCategory | null> {
  if (hasSupabaseAdmin()) {
    const supabase = createAdminClient() as any;
    let query = supabase.from('categories').select('*');
    query = UUID_REGEX.test(idOrSlug) ? query.eq('id', idOrSlug) : query.eq('slug', idOrSlug);
    const { data, error } = await query.maybeSingle();
    if (!error && data) {
      return mapDbCategory(data);
    }
    return null;
  }

  return inMemoryCategories.find((c) => c.id === idOrSlug || c.slug === idOrSlug) || null;
}

// The static Journal path takes precedence over the dynamic category route.
function checkJournalPath(slug: unknown) {
  if (typeof slug === 'string' && slug.trim().toLowerCase() === 'journal') {
    throw new Error('This URL is used by the journal. Choose a different collection slug.');
  }
}

export async function createAdminCategory(data: any): Promise<CatalogCategory> {
  const slug = (data.slug || data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).replace(/(^-|-$)/g, '');
  checkJournalPath(slug);
  const id = data.id && UUID_REGEX.test(data.id) ? data.id : crypto.randomUUID();

  const newCat: CatalogCategory = {
    id,
    slug,
    name: data.name,
    tagline: data.tagline || null,
    description: data.description || null,
    accent: data.accent || '#B8892D',
    eyebrow: data.eyebrow || data.name.toUpperCase(),
    imageUrl: data.imageUrl || data.image_url || null,
    sort_order: data.sort_order !== undefined ? Number(data.sort_order) : inMemoryCategories.length + 1,
    is_active: data.is_active !== undefined ? !!data.is_active : true,
    seo_title: data.seo_title || `${data.name} | BarakahBazar`,
    seo_description: data.seo_description || data.description || '',
  };

  if (hasSupabaseAdmin()) {
    const supabase = createAdminClient() as any;
    const { data: inserted, error } = await supabase
      .from('categories')
      .insert({
        id: newCat.id,
        slug: newCat.slug,
        name: newCat.name,
        tagline: newCat.tagline,
        description: newCat.description,
        sort_order: newCat.sort_order,
        is_active: newCat.is_active,
        seo_title: newCat.seo_title,
        seo_description: newCat.seo_description,
        image_url: newCat.imageUrl || null,
        accent: newCat.accent || '#B8892D',
        eyebrow: newCat.eyebrow || null,
      })
      .select()
      .single();

    if (error) {
      throw new Error(error.message || 'Database category insert failed');
    }
    return mapDbCategory(inserted);
  }

  const existingIdx = inMemoryCategories.findIndex((c) => c.slug === slug || c.id === id);
  if (existingIdx >= 0) {
    inMemoryCategories[existingIdx] = newCat;
  } else {
    inMemoryCategories.push(newCat);
  }

  return newCat;
}

export async function updateAdminCategory(idOrSlug: string, updateData: any): Promise<CatalogCategory | null> {
  checkJournalPath(updateData.slug);
  if (hasSupabaseAdmin()) {
    const existing = await getAdminCategoryById(idOrSlug);
    if (!existing) return null;

    const dbPayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (updateData.name !== undefined) dbPayload.name = updateData.name;
    if (updateData.slug !== undefined) dbPayload.slug = updateData.slug;
    if (updateData.tagline !== undefined) dbPayload.tagline = updateData.tagline;
    if (updateData.description !== undefined) dbPayload.description = updateData.description;
    if (updateData.sort_order !== undefined) dbPayload.sort_order = Number(updateData.sort_order);
    if (updateData.is_active !== undefined) dbPayload.is_active = Boolean(updateData.is_active);
    if (updateData.seo_title !== undefined) dbPayload.seo_title = updateData.seo_title;
    if (updateData.seo_description !== undefined) dbPayload.seo_description = updateData.seo_description;
    if (updateData.imageUrl !== undefined || updateData.image_url !== undefined) {
      dbPayload.image_url = (updateData.imageUrl ?? updateData.image_url) || null;
    }
    if (updateData.accent !== undefined) dbPayload.accent = updateData.accent || '#B8892D';
    if (updateData.eyebrow !== undefined) dbPayload.eyebrow = updateData.eyebrow || null;

    const supabase = createAdminClient() as any;
    const { data: updatedRow, error } = await supabase
      .from('categories')
      .update(dbPayload)
      .eq('id', existing.id)
      .select()
      .single();

    if (error) {
      throw new Error(error.message || 'Failed to update category in Supabase');
    }
    return mapDbCategory(updatedRow);
  }

  const idx = inMemoryCategories.findIndex((c) => c.id === idOrSlug || c.slug === idOrSlug);
  if (idx === -1) return null;

  const updated: CatalogCategory = {
    ...inMemoryCategories[idx],
    ...updateData,
    id: inMemoryCategories[idx].id,
    slug: updateData.slug || inMemoryCategories[idx].slug,
  };
  inMemoryCategories[idx] = updated;
  return updated;
}

export async function deleteAdminCategory(idOrSlug: string): Promise<boolean> {
  if (hasSupabaseAdmin()) {
    const existing = await getAdminCategoryById(idOrSlug);
    if (!existing) return false;
    const supabase = createAdminClient() as any;
    const { error } = await supabase.from('categories').delete().eq('id', existing.id);
    if (error) {
      throw new Error(error.message || 'Cannot delete category (products may still reference it)');
    }
    return true;
  }

  const idx = inMemoryCategories.findIndex((c) => c.id === idOrSlug || c.slug === idOrSlug);
  if (idx >= 0) {
    inMemoryCategories.splice(idx, 1);
  }
  return true;
}

export async function getAllAdminProducts(search?: string, categorySlug?: string) {
  if (hasSupabaseAdmin()) {
    const supabase = createAdminClient() as any;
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
      .order('created_at', { ascending: false });

    if (categorySlug) {
      query = query.eq('categories.slug', categorySlug);
    }
    if (search) {
      query = query.ilike('name', `%${search}%`);
    }

    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      return data.map(mapDbProduct);
    }
  }

  let result = [...inMemoryProducts];
  if (categorySlug) {
    result = result.filter((p) => p.category_slug === categorySlug);
  }
  if (search) {
    const q = search.toLowerCase();
    result = result.filter((p) => p.name.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q));
  }
  return result;
}

export async function getAdminProductById(id: string): Promise<CatalogProduct | null> {
  if (hasSupabaseAdmin()) {
    const supabase = createAdminClient() as any;
    let query = supabase
      .from('products')
      .select(`
        *,
        categories!inner(slug),
        product_variants(*),
        product_images(*)
      `);

    query = UUID_REGEX.test(id) ? query.eq('id', id) : query.eq('slug', id);
    const { data, error } = await query.maybeSingle();

    if (!error && data) {
      return mapDbProduct(data);
    }
    return null;
  }

  return inMemoryProducts.find((p) => p.id === id || p.slug === id) || null;
}

const CATEGORY_MAP: Record<string, string> = {
  bridal: '11111111-1111-1111-1111-111111111111',
  naturals: '22222222-2222-2222-2222-222222222222',
  'coconut-oil': '33333333-3333-3333-3333-333333333333',
};

async function resolveCategoryIdFromSlug(
  supabase: any,
  categorySlug?: string,
  explicitCategoryId?: string
): Promise<string | null> {
  if (explicitCategoryId && UUID_REGEX.test(explicitCategoryId)) {
    return explicitCategoryId;
  }
  if (categorySlug) {
    const { data } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', categorySlug)
      .maybeSingle();
    if (data?.id) return data.id;
  }
  return (categorySlug && CATEGORY_MAP[categorySlug]) || CATEGORY_MAP['bridal'] || null;
}

export async function createAdminProduct(productData: any): Promise<CatalogProduct> {
  const newId =
    productData.id && UUID_REGEX.test(productData.id) ? productData.id : crypto.randomUUID();

  const primaryImg = productData.images?.find((img: any) => img.is_primary);
  const thumbnailUrl =
    primaryImg?.storage_path || productData.images?.[0]?.storage_path || productData.thumbnail_url || null;

  const normalizeNetQuantity = (val: unknown): number | null => {
    if (val === null || val === undefined || val === '') return null;
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const normalizedVariants = (productData.variants || []).map((v: any, idx: number) => {
    const netQty = normalizeNetQuantity(v.net_quantity);
    return {
      id: v.id && UUID_REGEX.test(v.id) ? v.id : crypto.randomUUID(),
      product_id: newId,
      sku: v.sku || `${productData.slug.toUpperCase()}-${idx + 1}`,
      label: v.label || 'Default',
      option_values: v.option_values || {},
      price_paise: Math.max(1, Number(v.price_paise) || 100),
      compare_at_price_paise:
        v.compare_at_price_paise && Number(v.compare_at_price_paise) > 0
          ? Number(v.compare_at_price_paise)
          : null,
      stock: Math.max(0, Number(v.stock) || 0),
      net_quantity: netQty,
      net_unit: netQty ? v.net_unit || null : null,
      sort_order: idx,
      is_active: v.is_active !== undefined ? v.is_active : true,
    };
  });

  const normalizedImages = (productData.images || []).map((img: any, idx: number) => ({
    id: img.id && UUID_REGEX.test(img.id) ? img.id : crypto.randomUUID(),
    variant_id: img.variant_id && UUID_REGEX.test(img.variant_id) ? img.variant_id : null,
    color: img.color ? String(img.color).trim() : null,
    storage_path: img.storage_path,
    alt: img.alt || productData.name,
    sort_order: img.sort_order ?? idx,
    is_primary: !!img.is_primary,
  }));

  if (hasSupabaseAdmin()) {
    const supabase = createAdminClient() as any;
    const categoryId = await resolveCategoryIdFromSlug(
      supabase,
      productData.category_slug,
      productData.category_id
    );
    if (!categoryId) {
      throw new Error(`Category "${productData.category_slug}" not found.`);
    }

    const { error: prodErr } = await supabase.from('products').insert({
      id: newId,
      category_id: categoryId,
      slug: productData.slug,
      name: productData.name,
      short_description: productData.short_description || null,
      description: productData.description || null,
      attributes: productData.attributes || {},
      option_names: productData.option_names || [],
      badge: productData.badge || null,
      is_active: productData.is_active !== undefined ? productData.is_active : true,
      is_featured: !!productData.is_featured,
      seo_title: productData.seo_title || `${productData.name} | BarakahBazaar`,
      seo_description: productData.seo_description || productData.short_description || '',
      seo_keywords: productData.seo_keywords || [],
      thumbnail_url: thumbnailUrl,
    });

    if (prodErr) {
      throw new Error(prodErr.message || 'Database product insert failed');
    }

    if (normalizedVariants.length > 0) {
      const { error: varErr } = await supabase.from('product_variants').insert(
        normalizedVariants.map((v: any) => ({
          id: v.id,
          product_id: newId,
          sku: v.sku,
          label: v.label,
          option_values: v.option_values,
          price_paise: v.price_paise,
          compare_at_price_paise: v.compare_at_price_paise,
          stock: v.stock,
          net_quantity: v.net_quantity,
          net_unit: v.net_unit,
          sort_order: v.sort_order,
          is_active: v.is_active,
        }))
      );
      if (varErr) {
        throw new Error(varErr.message || 'Database variant insert failed');
      }
    }

    if (normalizedImages.length > 0) {
      const { error: imgErr } = await supabase.from('product_images').insert(
        normalizedImages.map((img: any) => ({
          id: img.id,
          product_id: newId,
          variant_id: img.variant_id || null,
          color: img.color || null,
          storage_path: img.storage_path,
          alt: img.alt,
          sort_order: img.sort_order,
          is_primary: img.is_primary,
        }))
      );
      if (imgErr) {
        console.error('Supabase image insert error:', imgErr);
      }
    }

    const created = await getAdminProductById(newId);
    if (created) return created;
  }

  const foundCat = inMemoryCategories.find(
    (c) => c.slug === productData.category_slug || c.id === productData.category_id
  );
  const newProduct: CatalogProduct = {
    id: newId,
    category_id: productData.category_id || foundCat?.id || CATEGORY_MAP[productData.category_slug] || CATEGORY_MAP['bridal'],
    category_slug: productData.category_slug || 'bridal',
    slug: productData.slug,
    name: productData.name,
    short_description: productData.short_description || null,
    description: productData.description || null,
    attributes: productData.attributes || {},
    option_names: productData.option_names || [],
    badge: productData.badge || null,
    is_active: productData.is_active !== undefined ? productData.is_active : true,
    is_featured: !!productData.is_featured,
    seo_title: productData.seo_title || `${productData.name} | BarakahBazar`,
    seo_description: productData.seo_description || productData.short_description || '',
    seo_keywords: productData.seo_keywords || [],
    thumbnail_url: thumbnailUrl,
    variants: normalizedVariants,
    images: normalizedImages,
    created_at: new Date().toISOString(),
    rating: { avg_rating: 5, review_count: 0 },
  };
  inMemoryProducts.unshift(newProduct);
  return newProduct;
}

export async function updateAdminProduct(id: string, updateData: any): Promise<CatalogProduct | null> {
  if (hasSupabaseAdmin()) {
    const supabase = createAdminClient() as any;
    const current = await getAdminProductById(id);
    if (!current) return null;

    let categoryId = current.category_id;
    if (updateData.category_id && UUID_REGEX.test(updateData.category_id)) {
      categoryId = updateData.category_id;
    } else if (updateData.category_slug && updateData.category_slug !== current.category_slug) {
      const resolved = await resolveCategoryIdFromSlug(supabase, updateData.category_slug);
      if (resolved) categoryId = resolved;
    }

    let thumbnailUrl = current.thumbnail_url;
    if (Array.isArray(updateData.images)) {
      const primaryImg = updateData.images.find((img: any) => img.is_primary);
      thumbnailUrl = primaryImg?.storage_path || updateData.images[0]?.storage_path || null;
    } else if (updateData.thumbnail_url !== undefined) {
      thumbnailUrl = updateData.thumbnail_url;
    }

    const productPatch: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };
    if (updateData.name !== undefined) productPatch.name = updateData.name;
    if (updateData.slug !== undefined) productPatch.slug = updateData.slug;
    if (categoryId !== current.category_id) productPatch.category_id = categoryId;
    if (updateData.badge !== undefined) productPatch.badge = updateData.badge;
    if (updateData.short_description !== undefined) productPatch.short_description = updateData.short_description;
    if (updateData.description !== undefined) productPatch.description = updateData.description;
    if (updateData.attributes !== undefined) productPatch.attributes = updateData.attributes;
    if (updateData.option_names !== undefined) productPatch.option_names = updateData.option_names;
    if (updateData.is_active !== undefined) productPatch.is_active = Boolean(updateData.is_active);
    if (updateData.is_featured !== undefined) productPatch.is_featured = Boolean(updateData.is_featured);
    if (updateData.seo_title !== undefined) productPatch.seo_title = updateData.seo_title;
    if (updateData.seo_description !== undefined) productPatch.seo_description = updateData.seo_description;
    if (updateData.seo_keywords !== undefined) productPatch.seo_keywords = updateData.seo_keywords;
    if (Array.isArray(updateData.images) || updateData.thumbnail_url !== undefined) {
      productPatch.thumbnail_url = thumbnailUrl;
    }

    const { error: prodErr } = await supabase
      .from('products')
      .update(productPatch)
      .eq('id', current.id);

    if (prodErr) {
      throw new Error(prodErr.message || 'Failed to update product');
    }

    // Sync variants in Supabase when provided
    if (Array.isArray(updateData.variants)) {
      const { data: existingVariants } = await supabase
        .from('product_variants')
        .select('id, sku')
        .eq('product_id', current.id);

      const existingIds = new Set<string>((existingVariants || []).map((v: any) => v.id));
      const existingBySku = new Map<string, string>(
        (existingVariants || []).map((v: any) => [String(v.sku), String(v.id)])
      );
      const keptIds = new Set<string>();

      for (let i = 0; i < updateData.variants.length; i++) {
        const v = updateData.variants[i];
        const matchedId =
          v.id && existingIds.has(v.id)
            ? v.id
            : existingBySku.get(String(v.sku)) || (v.id && UUID_REGEX.test(v.id) ? v.id : crypto.randomUUID());

        const parsedNetQty =
          v.net_quantity !== null &&
          v.net_quantity !== undefined &&
          v.net_quantity !== '' &&
          Number.isFinite(Number(v.net_quantity)) &&
          Number(v.net_quantity) > 0
            ? Number(v.net_quantity)
            : null;

        const variantRow = {
          id: matchedId,
          product_id: current.id,
          sku: v.sku || `${updateData.slug || current.slug}-${i + 1}`.toUpperCase(),
          label: v.label || 'Default',
          option_values: v.option_values || {},
          price_paise: Math.max(1, Number(v.price_paise) || 100),
          compare_at_price_paise:
            v.compare_at_price_paise && Number(v.compare_at_price_paise) > 0
              ? Number(v.compare_at_price_paise)
              : null,
          stock: Math.max(0, Number(v.stock) || 0),
          net_quantity: parsedNetQty,
          net_unit: parsedNetQty ? v.net_unit || null : null,
          sort_order: i,
          is_active: v.is_active !== undefined ? Boolean(v.is_active) : true,
          updated_at: new Date().toISOString(),
        };

        if (existingIds.has(matchedId)) {
          const { error: varUpdateErr } = await supabase
            .from('product_variants')
            .update(variantRow)
            .eq('id', matchedId);
          if (varUpdateErr) throw new Error(varUpdateErr.message);
        } else {
          const { error: varInsertErr } = await supabase.from('product_variants').insert(variantRow);
          if (varInsertErr) throw new Error(varInsertErr.message);
        }
        keptIds.add(matchedId);
      }

      // Remove or soft-deactivate variants omitted from the editor
      for (const oldVar of existingVariants || []) {
        if (!keptIds.has(oldVar.id)) {
          const { error: delErr } = await supabase
            .from('product_variants')
            .delete()
            .eq('id', oldVar.id);
          if (delErr) {
            // Referenced by past orders — deactivate instead of failing FK constraint
            await supabase
              .from('product_variants')
              .update({ is_active: false, stock: 0, updated_at: new Date().toISOString() })
              .eq('id', oldVar.id);
          }
        }
      }
    }

    // Sync gallery images in Supabase when provided
    if (Array.isArray(updateData.images)) {
      await supabase.from('product_images').delete().eq('product_id', current.id);

      if (updateData.images.length > 0) {
        const imgRows = updateData.images.map((img: any, idx: number) => ({
          id: img.id && UUID_REGEX.test(img.id) ? img.id : crypto.randomUUID(),
          product_id: current.id,
          variant_id: img.variant_id && UUID_REGEX.test(img.variant_id) ? img.variant_id : null,
          color: img.color ? String(img.color).trim() : null,
          storage_path: img.storage_path,
          alt: img.alt || updateData.name || current.name,
          sort_order: img.sort_order ?? idx,
          is_primary: !!img.is_primary,
        }));
        const { error: imgErr } = await supabase.from('product_images').insert(imgRows);
        if (imgErr) throw new Error(imgErr.message);
      }
    }

    return await getAdminProductById(current.id);
  }

  const idx = inMemoryProducts.findIndex((p) => p.id === id);
  if (idx === -1) return null;

  const current = inMemoryProducts[idx];
  const primaryImg = updateData.images?.find((img: any) => img.is_primary);
  const thumbnailUrl = primaryImg?.storage_path || updateData.thumbnail_url || current.thumbnail_url;

  const updated: CatalogProduct = {
    ...current,
    ...updateData,
    id: current.id,
    thumbnail_url: thumbnailUrl,
    variants: updateData.variants || current.variants,
    images: updateData.images || current.images,
  };
  inMemoryProducts[idx] = updated;
  return updated;
}

export async function deleteAdminProduct(id: string): Promise<boolean> {
  if (hasSupabaseAdmin()) {
    const supabase = createAdminClient() as any;

    await supabase.from('product_images').delete().eq('product_id', id);
    const { error: varDelErr } = await supabase.from('product_variants').delete().eq('product_id', id);
    const { error: prodDelErr } = await supabase.from('products').delete().eq('id', id);

    if (varDelErr || prodDelErr) {
      // Soft-delete if historical order_items reference this product
      await supabase
        .from('products')
        .update({ is_active: false, is_featured: false, updated_at: new Date().toISOString() })
        .eq('id', id);
      await supabase
        .from('product_variants')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('product_id', id);
    }
    return true;
  }

  const idx = inMemoryProducts.findIndex((p) => p.id === id);
  if (idx !== -1) {
    inMemoryProducts.splice(idx, 1);
  }
  return true;
}
