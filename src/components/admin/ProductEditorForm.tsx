'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Package,
  Layers,
  Image as ImageIcon,
  Globe,
  Sparkles,
  Star,
  ArrowLeft,
  Save,
  AlertCircle,
} from 'lucide-react';
import { CatalogProduct } from '@/lib/catalog/types';
import {
  ColorOptionItem,
  EditableVariant,
  buildOptionNames,
  inferOptionDimensions,
} from '@/lib/catalog/variant-builder';
import { VariantMatrixEditor } from './VariantMatrixEditor';
import { ColorWiseMediaEditor, EditableImage } from './ColorWiseMediaEditor';

interface ProductFormProps {
  initialProduct?: CatalogProduct | null;
  isEditing?: boolean;
}

export function ProductEditorForm({ initialProduct, isEditing = false }: ProductFormProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'basic' | 'variants' | 'media' | 'seo' | 'visibility'>('basic');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState(initialProduct?.name || '');
  const [slug, setSlug] = useState(initialProduct?.slug || '');
  const [slugCustomized, setSlugCustomized] = useState(isEditing);
  const [categorySlug, setCategorySlug] = useState(initialProduct?.category_slug || 'coconut-oil');
  const [availableCategories, setAvailableCategories] = useState<Array<{ slug: string; name: string }>>([
    { slug: 'coconut-oil', name: 'Barakah Kerala Pure Coconut Oil' },
    { slug: 'naturals', name: 'Barakah Naturals' },
    { slug: 'bridal', name: 'Barakah Bridal Collections' },
  ]);

  useEffect(() => {
    fetch('/api/admin/categories')
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && Array.isArray(data.categories) && data.categories.length > 0) {
          setAvailableCategories(data.categories);
          if (!isEditing && !initialProduct?.category_slug) {
            setCategorySlug(data.categories[0].slug);
          }
        }
      })
      .catch(() => {});
  }, [isEditing, initialProduct?.category_slug]);

  const [badge, setBadge] = useState(initialProduct?.badge || '');
  const [shortDescription, setShortDescription] = useState(initialProduct?.short_description || '');
  const [description, setDescription] = useState(initialProduct?.description || '');

  // Featured and Active
  const [isFeatured, setIsFeatured] = useState(initialProduct?.is_featured || false);
  const [isActive, setIsActive] = useState(initialProduct?.is_active ?? true);

  // SEO
  const [seoTitle, setSeoTitle] = useState(initialProduct?.seo_title || '');
  const [seoDescription, setSeoDescription] = useState(initialProduct?.seo_description || '');
  const [seoKeywords, setSeoKeywords] = useState(initialProduct?.seo_keywords?.join(', ') || '');

  const initialVariants: EditableVariant[] =
    initialProduct?.variants?.map((v) => ({
      id: v.id,
      label: v.label,
      sku: v.sku,
      priceRupees: v.price_paise / 100,
      comparePriceRupees: v.compare_at_price_paise ? v.compare_at_price_paise / 100 : '',
      stock: v.stock,
      netQuantity: v.net_quantity || '',
      netUnit: (v.net_unit as 'g' | 'ml' | 'piece') || 'piece',
      option_values: (v.option_values as Record<string, string>) || {},
      is_active: v.is_active ?? true,
    })) || [
      {
        id: `var_${Date.now()}_1`,
        label: 'Default',
        sku: 'SKU-001',
        priceRupees: 999,
        comparePriceRupees: '',
        stock: 50,
        netQuantity: '',
        netUnit: 'piece',
        option_values: {},
        is_active: true,
      },
    ];

  const inferred = inferOptionDimensions(initialVariants);

  // Structured Option Axes State
  const [useColour, setUseColour] = useState<boolean>(inferred.useColour);
  const [useSize, setUseSize] = useState<boolean>(inferred.useSize);
  const [usePackSize, setUsePackSize] = useState<boolean>(inferred.usePackSize);
  const [colours, setColours] = useState<ColorOptionItem[]>(inferred.colours);
  const [sizes, setSizes] = useState<string[]>(inferred.sizes);
  const [packSizes, setPackSizes] = useState<string[]>(inferred.packSizes);

  // Variants State
  const [variants, setVariants] = useState<EditableVariant[]>(initialVariants);

  // Media / Gallery State (supports colour & variant assignment)
  const [images, setImages] = useState<EditableImage[]>(
    initialProduct?.images?.map((img) => ({
      id: img.id,
      storage_path: img.storage_path || '',
      cloudinary_public_id: img.cloudinary_public_id || null,
      alt: img.alt || '',
      is_primary: img.is_primary,
      sort_order: img.sort_order,
      color: img.color || null,
      variant_id: img.variant_id || null,
    })) || []
  );

  // Auto-generate slug when name changes
  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugCustomized) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      setSlug(generated);
    }
  };

  // Form Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('Product name is required.');
      setActiveTab('basic');
      return;
    }
    if (!slug.trim()) {
      setErrorMsg('Product slug is required.');
      setActiveTab('basic');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name,
        slug,
        category_slug: categorySlug,
        badge: badge.trim() || null,
        short_description: shortDescription.trim() || null,
        description: description.trim() || null,
        option_names: buildOptionNames({ useColour, useSize, usePackSize }),
        is_featured: isFeatured,
        is_active: isActive,
        seo_title: seoTitle.trim() || null,
        seo_description: seoDescription.trim() || null,
        seo_keywords: seoKeywords
          ? seoKeywords
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean)
          : [],
        images: images.map((img, i) => ({
          id: img.id,
          variant_id: img.variant_id || null,
          color: img.color || null,
          storage_path: img.storage_path,
          cloudinary_public_id: img.cloudinary_public_id,
          alt: img.alt || name,
          sort_order: i,
          is_primary: !!img.is_primary,
        })),
        variants: variants.map((v) => {
          const parsedNetQty =
            v.netQuantity !== '' && Number.isFinite(Number(v.netQuantity)) && Number(v.netQuantity) > 0
              ? Number(v.netQuantity)
              : null;
          return {
            id: v.id,
            label: v.label,
            sku: v.sku,
            price_paise: Math.max(100, Math.round(Number(v.priceRupees) * 100)),
            compare_at_price_paise:
              v.comparePriceRupees && Number(v.comparePriceRupees) > 0
                ? Math.round(Number(v.comparePriceRupees) * 100)
                : null,
            stock: Math.max(0, Number(v.stock) || 0),
            net_quantity: parsedNetQty,
            net_unit: parsedNetQty ? ((v.netUnit as any) || null) : null,
            option_values:
              Object.keys(v.option_values || {}).length > 0
                ? v.option_values
                : { Label: v.label },
          };
        }),
      };

      const url = isEditing && initialProduct
        ? `/api/admin/products/${initialProduct.id}`
        : '/api/admin/products';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || 'Failed to save product');
      }

      router.push('/admin/products');
      router.refresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error saving product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Top Bar with Navigation and Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2 border-b border-[#E8DCC2]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/admin/products')}
            className="p-2 rounded-md hover:bg-[#E8DCC2]/40 text-[#786F5E] transition-colors"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="font-serif font-bold text-2xl text-[#16140F] m-0">
              {isEditing ? `Edit: ${initialProduct?.name}` : 'Create New Product'}
            </h1>
            <p className="text-xs text-[#786F5E] mt-0.5 m-0">
              {isEditing ? `ID: ${initialProduct?.id}` : 'Fill details below to add item to store catalog'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => router.push('/admin/products')}
            className="flex-1 sm:flex-initial px-4 py-2 border border-[#E8DCC2] rounded-md text-xs font-semibold text-[#554E41] hover:bg-[#FAF7F0] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 bg-[#B98725] hover:bg-[#a6771d] text-white px-6 py-2 rounded-md text-xs font-bold uppercase tracking-wider shadow-md transition-all disabled:opacity-50"
          >
            <Save size={15} />
            <span>{saving ? 'Saving...' : 'Save Product'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-md text-xs flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Tab Selector Navigation */}
      <div className="flex overflow-x-auto border-b border-[#E8DCC2] gap-2 pb-0">
        {[
          { id: 'basic', label: '1. Basic Info', icon: Package },
          { id: 'variants', label: '2. Pricing & Variants', icon: Layers },
          { id: 'media', label: '3. Media & Thumbnail', icon: ImageIcon },
          { id: 'seo', label: '4. SEO & Preview', icon: Globe },
          { id: 'visibility', label: '5. Merchandising', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 border-b-2 text-xs font-bold tracking-wider uppercase transition-all whitespace-nowrap ${
                active
                  ? 'border-[#B98725] text-[#B98725] bg-[#B98725]/5'
                  : 'border-transparent text-[#786F5E] hover:text-[#16140F]'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ============================================================== */}
      {/* TAB 1: BASIC INFORMATION */}
      {/* ============================================================== */}
      {activeTab === 'basic' && (
        <div className="bg-white p-6 rounded-xl border border-[#E8DCC2] shadow-sm space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
                Product Title *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Royal Emerald Bridal Suit"
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-md text-sm text-[#16140F] focus:outline-none focus:border-[#B98725] bg-[#FCFAF5]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
                URL Slug *
              </label>
              <div className="flex items-center">
                <span className="px-3 py-2 bg-[#FAF7F0] border border-r-0 border-[#E8DCC2] text-xs text-[#786F5E] rounded-l-md">
                  /{categorySlug}/
                </span>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugCustomized(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="royal-emerald-bridal-suit"
                  className="w-full px-3 py-2 border border-[#E8DCC2] rounded-r-md text-sm text-[#16140F] font-mono focus:outline-none focus:border-[#B98725] bg-[#FCFAF5]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
                Store Category *
              </label>
              <select
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-md text-sm text-[#16140F] focus:outline-none focus:border-[#B98725] bg-[#FCFAF5]"
              >
                {availableCategories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
                Product Badge (Optional)
              </label>
              <input
                type="text"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                placeholder="BESTSELLER, NEW, 20% OFF, LIMITED"
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-md text-sm text-[#16140F] focus:outline-none focus:border-[#B98725] bg-[#FCFAF5]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
              Short Description (Catalog Hover & WhatsApp Preview)
            </label>
            <input
              type="text"
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Brief 1-sentence highlight of the item"
              className="w-full px-3 py-2 border border-[#E8DCC2] rounded-md text-sm text-[#16140F] focus:outline-none focus:border-[#B98725] bg-[#FCFAF5]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
              Full Product Description
            </label>
            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed product composition, craftsmanship details, dimensions, and usage instructions..."
              className="w-full px-3 py-2 border border-[#E8DCC2] rounded-md text-sm text-[#16140F] focus:outline-none focus:border-[#B98725] bg-[#FCFAF5]"
            />
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: PRICING & VARIANTS */}
      {/* ============================================================== */}
      {activeTab === 'variants' && (
        <VariantMatrixEditor
          productSlug={slug}
          variants={variants}
          onChangeVariants={setVariants}
          useColour={useColour}
          onToggleColour={setUseColour}
          useSize={useSize}
          onToggleSize={setUseSize}
          usePackSize={usePackSize}
          onTogglePackSize={setUsePackSize}
          colours={colours}
          onChangeColours={setColours}
          sizes={sizes}
          onChangeSizes={setSizes}
          packSizes={packSizes}
          onChangePackSizes={setPackSizes}
        />
      )}

      {/* ============================================================== */}
      {/* TAB 3: MEDIA & COLOUR-WISE GALLERY (CLOUDINARY) */}
      {/* ============================================================== */}
      {activeTab === 'media' && (
        <ColorWiseMediaEditor
          productName={name}
          images={images}
          onChangeImages={setImages}
          colours={colours}
          onAddColour={(newCol) => {
            if (!useColour) setUseColour(true);
            setColours((prev) =>
              prev.some((c) => c.name.toLowerCase() === newCol.name.toLowerCase())
                ? prev
                : [...prev, newCol]
            );
          }}
          variants={variants}
        />
      )}

      {/* ============================================================== */}
      {/* TAB 4: SEO & GOOGLE PREVIEW */}
      {/* ============================================================== */}
      {activeTab === 'seo' && (
        <div className="bg-white p-6 rounded-xl border border-[#E8DCC2] shadow-sm space-y-6">
          <div>
            <h3 className="font-serif font-bold text-base text-[#16140F] m-0">
              Search Engine Optimization (SEO) & Google Preview
            </h3>
            <p className="text-xs text-[#786F5E] mt-0.5 m-0">
              Customize meta tags to rank higher on Google search results and WhatsApp social card previews.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider">
                  SEO Meta Title
                </label>
                <span
                  className={`text-[11px] font-mono ${
                    seoTitle.length > 60 ? 'text-rose-600 font-bold' : 'text-[#786F5E]'
                  }`}
                >
                  {seoTitle.length}/60 characters
                </span>
              </div>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder={name ? `${name} | BarakahBazaar` : 'Buy Authentic Coconut Oil | BarakahBazaar'}
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-md text-sm text-[#16140F] bg-[#FCFAF5]"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider">
                  SEO Meta Description
                </label>
                <span
                  className={`text-[11px] font-mono ${
                    seoDescription.length > 160 ? 'text-rose-600 font-bold' : 'text-[#786F5E]'
                  }`}
                >
                  {seoDescription.length}/160 characters
                </span>
              </div>
              <textarea
                rows={3}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="High-converting snippet describing the product for search engine users..."
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-md text-sm text-[#16140F] bg-[#FCFAF5]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
                Target Keywords (Comma-separated)
              </label>
              <input
                type="text"
                value={seoKeywords}
                onChange={(e) => setSeoKeywords(e.target.value)}
                placeholder="coconut oil, cold pressed, edible oil, virgin oil"
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-md text-sm text-[#16140F] bg-[#FCFAF5]"
              />
            </div>
          </div>

          {/* Live Google SERP Card Preview */}
          <div className="pt-4 border-t border-[#E8DCC2] space-y-2">
            <span className="text-xs font-bold text-[#16140F] uppercase tracking-wider flex items-center gap-1.5">
              <Globe size={14} className="text-emerald-700" />
              <span>Live Google Search Snippet Preview</span>
            </span>

            <div className="p-4 bg-[#F8F9FA] border border-[#DADCE0] rounded-xl font-sans max-w-2xl space-y-1">
              <div className="flex items-center gap-2 text-xs text-[#202124]">
                <div className="w-5 h-5 rounded-full bg-[#0F3E2E] flex items-center justify-center text-[10px] text-[#C5A880] font-bold">
                  B
                </div>
                <div>
                  <span className="font-medium">BarakahBazaar</span>
                  <span className="text-[#5F6368] font-mono text-[11px] block truncate">
                    https://barakahbazaar.com › shop › {categorySlug} › {slug || 'product-slug'}
                  </span>
                </div>
              </div>

              <h4 className="text-base font-medium text-[#1a0dab] hover:underline cursor-pointer m-0 pt-1">
                {seoTitle || (name ? `${name} | BarakahBazaar` : 'BarakahBazaar Product Title')}
              </h4>

              <p className="text-xs text-[#4d5156] leading-relaxed m-0">
                {seoDescription ||
                  shortDescription ||
                  'Discover authentic luxury products handcrafted with barakah. Fast delivery across India.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 5: MERCHANDISING & VISIBILITY */}
      {/* ============================================================== */}
      {activeTab === 'visibility' && (
        <div className="bg-white p-6 rounded-xl border border-[#E8DCC2] shadow-sm space-y-6">
          <div>
            <h3 className="font-serif font-bold text-base text-[#16140F] m-0">
              Merchandising & Storefront Visibility
            </h3>
            <p className="text-xs text-[#786F5E] mt-0.5 m-0">
              Control where and how this product appears to customers across the site.
            </p>
          </div>

          <div className="space-y-4">
            {/* Featured Toggle */}
            <div className="p-4 border border-[#E8DCC2] rounded-lg bg-[#FCFAF5] flex items-center justify-between">
              <div>
                <span className="font-bold text-sm text-[#16140F] flex items-center gap-1.5">
                  <Star size={16} className={isFeatured ? 'text-[#B98725] fill-[#B98725]' : 'text-zinc-400'} />
                  <span>Featured Product</span>
                </span>
                <p className="text-xs text-[#786F5E] mt-1 max-w-md m-0">
                  When enabled, this item will be prominently showcased in the "Our Collections / Featured Highlights" section on the homepage.
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#B98725]"></div>
              </label>
            </div>

            {/* Active / Publish Toggle */}
            <div className="p-4 border border-[#E8DCC2] rounded-lg bg-[#FCFAF5] flex items-center justify-between">
              <div>
                <span className="font-bold text-sm text-[#16140F]">
                  Publish Status (Active in Store)
                </span>
                <p className="text-xs text-[#786F5E] mt-1 max-w-md m-0">
                  Toggle to "Draft" to hide this product from the storefront catalog, search results, and checkout while working on it.
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-zinc-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
