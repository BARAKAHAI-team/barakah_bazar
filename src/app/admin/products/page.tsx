'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Package,
  Plus,
  Search,
  Filter,
  Trash2,
  Edit,
  ExternalLink,
  Star,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Save,
} from 'lucide-react';
import { CatalogProduct } from '@/lib/catalog/types';

interface InlineVariantDraft {
  id: string;
  label: string;
  sku: string;
  priceRupees: number;
  comparePriceRupees: number | '';
  stock: number;
  option_values: Record<string, string>;
  net_quantity: number | null;
  net_unit: 'g' | 'ml' | 'piece' | null;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [categories, setCategories] = useState<Array<{ slug: string; name: string }>>([
    { slug: 'coconut-oil', name: 'Kerala Pure Coconut Oil' },
    { slug: 'naturals', name: 'Barakah Naturals' },
    { slug: 'bridal', name: 'Bridal Collections' },
  ]);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const [variantDrafts, setVariantDrafts] = useState<Record<string, InlineVariantDraft[]>>({});
  const [savingVariantsId, setSavingVariantsId] = useState<string | null>(null);
  const [savedVariantsBanner, setSavedVariantsBanner] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/categories')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.ok && Array.isArray(data.categories) && data.categories.length > 0) {
          setCategories(data.categories.map((c: any) => ({ slug: c.slug, name: c.name })));
        }
      })
      .catch(() => {});
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      let url = '/api/admin/products';
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter) params.set('category', categoryFilter);
      if (params.toString()) url += `?${params.toString()}`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
      }
    } catch (err) {
      console.error('Failed to fetch products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [categoryFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProducts();
  };

  const toggleFeatured = async (product: CatalogProduct) => {
    setUpdatingId(product.id);
    const newFeatured = !product.is_featured;
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_featured: newFeatured }),
      });
      if (res.ok) {
        setProducts((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, is_featured: newFeatured } : p))
        );
      }
    } catch (err) {
      alert('Failed to update featured status');
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleActive = async (product: CatalogProduct) => {
    setUpdatingId(product.id);
    const newActive = !product.is_active;
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: newActive }),
      });
      if (res.ok) {
        setProducts((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, is_active: newActive } : p))
        );
      }
    } catch (err) {
      alert('Failed to update active status');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (product: CatalogProduct) => {
    if (!confirm(`Are you sure you want to delete "${product.name}"?`)) return;
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setProducts((prev) => prev.filter((p) => p.id !== product.id));
      } else {
        alert('Failed to delete product');
      }
    } catch {
      alert('Error deleting product');
    }
  };

  const toggleExpandVariants = (prod: CatalogProduct) => {
    if (expandedProductId === prod.id) {
      setExpandedProductId(null);
      return;
    }

    setVariantDrafts((prev) => ({
      ...prev,
      [prod.id]: (prod.variants || [])
        .filter((v) => v.is_active !== false)
        .map((v) => ({
          id: v.id,
          label: v.label,
          sku: v.sku,
          priceRupees: v.price_paise / 100,
          comparePriceRupees: v.compare_at_price_paise ? v.compare_at_price_paise / 100 : '',
          stock: v.stock,
          option_values: (v.option_values as Record<string, string>) || {},
          net_quantity: v.net_quantity,
          net_unit: v.net_unit,
        })),
    }));
    setExpandedProductId(prod.id);
  };

  const updateInlineDraft = (
    productId: string,
    variantIdx: number,
    patch: Partial<InlineVariantDraft>
  ) => {
    setVariantDrafts((prev) => ({
      ...prev,
      [productId]: (prev[productId] || []).map((v, i) =>
        i === variantIdx ? { ...v, ...patch } : v
      ),
    }));
  };

  const handleSaveInlineVariants = async (prod: CatalogProduct) => {
    const drafts = variantDrafts[prod.id];
    if (!drafts || drafts.length === 0) return;

    setSavingVariantsId(prod.id);
    try {
      const payload = {
        variants: drafts.map((v) => ({
          id: v.id,
          label: v.label,
          sku: v.sku,
          price_paise: Math.max(100, Math.round(Number(v.priceRupees) * 100)),
          compare_at_price_paise:
            v.comparePriceRupees !== '' && Number(v.comparePriceRupees) > 0
              ? Math.round(Number(v.comparePriceRupees) * 100)
              : null,
          stock: Math.max(0, Number(v.stock) || 0),
          option_values: v.option_values || {},
          net_quantity: v.net_quantity ?? null,
          net_unit: v.net_unit ?? null,
        })),
      };

      const res = await fetch(`/api/admin/products/${prod.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data?.error?.message || 'Failed to save variant changes');
        return;
      }

      if (data.product) {
        setProducts((prev) => prev.map((p) => (p.id === prod.id ? data.product : p)));
      }
      setSavedVariantsBanner(prod.id);
      setTimeout(() => setSavedVariantsBanner(null), 2500);
    } catch {
      alert('Network error while saving variant changes');
    } finally {
      setSavingVariantsId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Title and Add Button */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif font-bold text-2xl sm:text-3xl text-[#16140F] m-0">
            Products & Catalog
          </h1>
          <p className="text-xs sm:text-sm text-[#786F5E] mt-1 m-0">
            Create, update, organize multiple images, optimize SEO, and manage stock inventory.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="inline-flex items-center gap-2 bg-[#B98725] hover:bg-[#a6771d] text-white px-5 py-2.5 rounded-md text-xs font-bold tracking-wider uppercase transition-all shadow-md no-underline whitespace-nowrap"
        >
          <Plus size={16} />
          <span>Add New Product</span>
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-[#E8DCC2] shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8C8270]" />
          <input
            type="text"
            placeholder="Search by product name or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-[#E8DCC2] rounded-md text-xs text-[#16140F] focus:outline-none focus:border-[#B98725] bg-[#FCFAF5]"
          />
        </form>

        <div className="flex items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 border border-[#E8DCC2] rounded-md text-xs text-[#16140F] bg-[#FCFAF5] focus:outline-none focus:border-[#B98725]"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>

          <button
            onClick={fetchProducts}
            className="p-2 border border-[#E8DCC2] rounded-md hover:bg-[#FAF7F0] text-[#786F5E] transition-colors"
            title="Refresh Catalog"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Catalog Table */}
      <div className="bg-white rounded-xl border border-[#E8DCC2] shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-[#786F5E]">Loading products catalog...</div>
        ) : products.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Package size={36} className="mx-auto text-[#C5A880]" />
            <p className="text-sm font-semibold text-[#16140F]">No products found</p>
            <p className="text-xs text-[#786F5E]">Try adjusting your search filter or create a new product.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F0] text-[#786F5E] uppercase tracking-wider border-b border-[#E8DCC2]">
                <tr>
                  <th className="px-5 py-3">Thumbnail</th>
                  <th className="px-5 py-3">Product Name</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Pricing</th>
                  <th className="px-5 py-3">Stock</th>
                  <th className="px-5 py-3 text-center">Featured</th>
                  <th className="px-5 py-3 text-center">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E8D5]">
                {products.map((prod) => {
                  const thumbnail =
                    prod.thumbnail_url ||
                    prod.images?.find((img) => img.is_primary)?.storage_path ||
                    prod.images?.[0]?.storage_path ||
                    '/images/placeholder.png';
                  const activeVariants = (prod.variants || []).filter((v) => v.is_active !== false);
                  const prices = activeVariants.map((v) => v.price_paise).filter((p) => p > 0);
                  const minPricePaise = prices.length > 0 ? Math.min(...prices) : 0;
                  const maxPricePaise = prices.length > 0 ? Math.max(...prices) : 0;
                  const priceDisplay =
                    prices.length === 0
                      ? '₹0'
                      : minPricePaise === maxPricePaise
                      ? `₹${(minPricePaise / 100).toLocaleString('en-IN')}`
                      : `₹${(minPricePaise / 100).toLocaleString('en-IN')} – ₹${(maxPricePaise / 100).toLocaleString('en-IN')}`;
                  const totalStock = activeVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
                  const isUpdating = updatingId === prod.id;
                  const isExpanded = expandedProductId === prod.id;
                  const drafts = variantDrafts[prod.id] || [];

                  return (
                    <React.Fragment key={prod.id}>
                    <tr className={`transition-colors ${isExpanded ? 'bg-[#FAF7F0]' : 'hover:bg-[#FCFAF5]'}`}>
                      {/* Thumbnail */}
                      <td className="px-5 py-3">
                        <div className="relative w-12 h-12 rounded border border-[#E8DCC2] overflow-hidden bg-[#FAF7F0] shrink-0">
                          <img src={thumbnail} alt={prod.name} className="w-full h-full object-cover" />
                          {prod.images && prod.images.length > 1 && (
                            <span className="absolute bottom-0 right-0 bg-[#0F3E2E] text-white text-[9px] px-1 font-bold rounded-tl">
                              +{prod.images.length}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Name & Slug */}
                      <td className="px-5 py-3 max-w-xs">
                        <span className="font-semibold text-[#16140F] block truncate">{prod.name}</span>
                        <span className="text-[11px] text-[#8C8270] font-mono block">/{prod.slug}</span>
                        {prod.badge && (
                          <span className="inline-block mt-1 text-[9px] font-bold uppercase bg-[#B98725]/15 text-[#8F6616] px-1.5 py-0.2 rounded border border-[#B98725]/30">
                            {prod.badge}
                          </span>
                        )}
                      </td>

                      {/* Category */}
                      <td className="px-5 py-3">
                        <span className="capitalize font-medium text-[#554E41] bg-[#FAF7F0] px-2 py-1 rounded border border-[#E8DCC2]/60">
                          {prod.category_slug}
                        </span>
                      </td>

                      {/* Pricing & Variant Dropdown Trigger */}
                      <td className="px-5 py-3">
                        <span className="font-bold text-[#16140F] whitespace-nowrap block">{priceDisplay}</span>
                        <button
                          type="button"
                          onClick={() => toggleExpandVariants(prod)}
                          className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#E8DCC2] bg-white hover:border-[#B98725] text-[10px] font-semibold text-[#554E41] cursor-pointer transition-colors"
                          title="Expand to view and edit variants"
                        >
                          <span>
                            {activeVariants.length} {activeVariants.length === 1 ? 'variant' : 'variants'}
                          </span>
                          {isExpanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                        </button>
                      </td>

                      {/* Stock */}
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-semibold ${
                              totalStock <= 0
                                ? 'text-rose-600'
                                : totalStock < 5
                                ? 'text-amber-600'
                                : 'text-emerald-700'
                            }`}
                          >
                            {totalStock} in stock
                          </span>
                          {totalStock < 5 && (
                            <span title="Low inventory">
                              <AlertCircle size={12} className="text-amber-600" />
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Featured Toggle */}
                      <td className="px-5 py-3 text-center">
                        <button
                          onClick={() => toggleFeatured(prod)}
                          disabled={isUpdating}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all ${
                            prod.is_featured
                              ? 'bg-[#B98725] text-white shadow-xs'
                              : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200'
                          }`}
                          title="Click to toggle featured status on homepage"
                        >
                          <Star size={11} className={prod.is_featured ? 'fill-white' : ''} />
                          <span>{prod.is_featured ? 'Featured' : 'Standard'}</span>
                        </button>
                      </td>

                      {/* Active Status Toggle */}
                      <td className="px-5 py-3 text-center">
                        <button
                          onClick={() => toggleActive(prod)}
                          disabled={isUpdating}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all ${
                            prod.is_active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-zinc-100 text-zinc-500 hover:bg-zinc-200'
                          }`}
                          title="Click to publish or draft"
                        >
                          {prod.is_active ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                          <span>{prod.is_active ? 'Active' : 'Draft'}</span>
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => toggleExpandVariants(prod)}
                            className="p-1.5 rounded hover:bg-[#FAF7F0] text-[#0F3E2E] transition-colors cursor-pointer"
                            title="Quick Edit Variants"
                          >
                            {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                          </button>
                          <Link
                            href={`/admin/products/${prod.id}`}
                            className="p-1.5 rounded hover:bg-[#FAF7F0] text-[#B98725] transition-colors"
                            title="Edit Product"
                          >
                            <Edit size={15} />
                          </Link>
                          <button
                            onClick={() => handleDelete(prod)}
                            className="p-1.5 rounded hover:bg-rose-50 text-rose-600 transition-colors cursor-pointer"
                            title="Delete Product"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-[#FAF7F0]/70">
                        <td colSpan={8} className="px-6 py-4 border-t border-[#E8DCC2]">
                          <div className="bg-white rounded-lg border border-[#E8DCC2] p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F0E8D5]">
                              <div>
                                <span className="text-xs font-bold uppercase tracking-wider text-[#0F3E2E] block">
                                  Variants for {prod.name} ({drafts.length})
                                </span>
                                <span className="text-[11px] text-[#786F5E]">
                                  Edit SKU, price, MRP, or stock directly below. All variants share the parent product&apos;s short &amp; full description.
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Link
                                  href={`/admin/products/${prod.id}`}
                                  className="px-3 py-1.5 rounded border border-[#E8DCC2] bg-[#FAF7F0] hover:bg-[#EFE6D2] text-[11px] font-semibold text-[#16140F] no-underline"
                                >
                                  Full Editor (Options &amp; Photos) &rarr;
                                </Link>
                                <button
                                  type="button"
                                  disabled={savingVariantsId === prod.id}
                                  onClick={() => handleSaveInlineVariants(prod)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#B98725] hover:bg-[#a6771d] text-white text-[11px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                                >
                                  <Save size={12} />
                                  <span>
                                    {savingVariantsId === prod.id
                                      ? 'Saving...'
                                      : savedVariantsBanner === prod.id
                                      ? 'Saved ✓'
                                      : 'Save Variants'}
                                  </span>
                                </button>
                              </div>
                            </div>

                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs">
                                <thead className="text-[10px] uppercase tracking-wider text-[#786F5E] border-b border-[#F0E8D5]">
                                  <tr>
                                    <th className="py-2 pr-3">Variant Option</th>
                                    <th className="py-2 pr-3">SKU (Unique)</th>
                                    <th className="py-2 pr-3">Price (₹)</th>
                                    <th className="py-2 pr-3">MRP (₹)</th>
                                    <th className="py-2">Stock</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F5EFE2]">
                                  {drafts.map((v, vIdx) => (
                                    <tr key={v.id}>
                                      <td className="py-2 pr-3 font-semibold text-[#16140F]">
                                        <div className="flex items-center gap-2">
                                          {v.option_values?.['ColourHex'] && (
                                            <span
                                              className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                                              style={{ backgroundColor: v.option_values['ColourHex'] }}
                                            />
                                          )}
                                          <span>{v.label}</span>
                                        </div>
                                      </td>
                                      <td className="py-2 pr-3">
                                        <input
                                          type="text"
                                          value={v.sku}
                                          onChange={(e) =>
                                            updateInlineDraft(prod.id, vIdx, { sku: e.target.value })
                                          }
                                          className="w-40 px-2 py-1 border border-[#E8DCC2] rounded text-[11px] font-mono bg-[#FCFAF5]"
                                        />
                                      </td>
                                      <td className="py-2 pr-3">
                                        <input
                                          type="number"
                                          min={1}
                                          value={v.priceRupees}
                                          onChange={(e) =>
                                            updateInlineDraft(prod.id, vIdx, {
                                              priceRupees: Number(e.target.value),
                                            })
                                          }
                                          className="w-24 px-2 py-1 border border-[#E8DCC2] rounded text-xs font-semibold bg-[#FCFAF5]"
                                        />
                                      </td>
                                      <td className="py-2 pr-3">
                                        <input
                                          type="number"
                                          min={0}
                                          value={v.comparePriceRupees}
                                          placeholder="-"
                                          onChange={(e) =>
                                            updateInlineDraft(prod.id, vIdx, {
                                              comparePriceRupees: e.target.value
                                                ? Number(e.target.value)
                                                : '',
                                            })
                                          }
                                          className="w-24 px-2 py-1 border border-[#E8DCC2] rounded text-xs bg-[#FCFAF5]"
                                        />
                                      </td>
                                      <td className="py-2">
                                        <input
                                          type="number"
                                          min={0}
                                          value={v.stock}
                                          onChange={(e) =>
                                            updateInlineDraft(prod.id, vIdx, {
                                              stock: Number(e.target.value),
                                            })
                                          }
                                          className="w-20 px-2 py-1 border border-[#E8DCC2] rounded text-xs font-bold text-emerald-800 bg-[#FCFAF5]"
                                        />
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
