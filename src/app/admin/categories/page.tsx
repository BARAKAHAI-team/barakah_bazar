'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import {
  Layers,
  Plus,
  Edit2,
  Trash2,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  FolderPlus,
  AlertCircle,
  Eye,
  Upload,
  SlidersHorizontal,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  CardAspectRatio,
  CategoryImageFit,
  CategoryImagePosition,
  CollectionsDisplaySettings,
  DEFAULT_COLLECTIONS_DISPLAY,
  resolveCategoryCardFrame,
} from '@/lib/catalog/collections-display-shared';
import { bufferSelectedFiles, uploadAdminImageFile } from '@/lib/uploads/client-upload';
import { CategoryCardImage } from '@/components/shop/CategoryCardImage';

interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  accent: string;
  eyebrow?: string | null;
  imageUrl?: string | null;
  sort_order?: number;
  is_active?: boolean;
  productCount?: number;
  seo_title?: string | null;
  seo_description?: string | null;
}

const PRESET_ACCENTS = [
  { name: 'Antique Gold', color: '#B8892D' },
  { name: 'Heritage Ochre', color: '#8A641A' },
  { name: 'Forest Emerald', color: '#0F3E2E' },
  { name: 'Royal Burgundy', color: '#7A1A28' },
  { name: 'Botanical Plum', color: '#5B1730' },
  { name: 'Deep Midnight', color: '#1A1A17' },
];

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Form fields
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formEyebrow, setFormEyebrow] = useState('');
  const [formTagline, setFormTagline] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formAccent, setFormAccent] = useState('#B8892D');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formSortOrder, setFormSortOrder] = useState(1);
  const [formIsActive, setFormIsActive] = useState(true);
  const [formSeoTitle, setFormSeoTitle] = useState('');
  const [formSeoDesc, setFormSeoDesc] = useState('');
  const [formImageFit, setFormImageFit] = useState<CategoryImageFit>('contain');
  const [formImagePosition, setFormImagePosition] = useState<CategoryImagePosition>('top');
  const [uploadingImage, setUploadingImage] = useState(false);

  // Storefront Collection Display & Framing Settings
  const [displaySettings, setDisplaySettings] = useState<CollectionsDisplaySettings>(
    DEFAULT_COLLECTIONS_DISPLAY
  );
  const [savingDisplay, setSavingDisplay] = useState(false);
  const [displayPanelOpen, setDisplayPanelOpen] = useState(false);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const [catRes, displayRes] = await Promise.all([
        fetch('/api/admin/categories'),
        fetch('/api/admin/categories/display'),
      ]);
      const [catData, displayData] = await Promise.all([catRes.json(), displayRes.json()]);

      if (catData.ok && Array.isArray(catData.categories)) {
        setCategories(catData.categories);
      } else {
        showToast(catData.error?.message || 'Failed to load categories', 'error');
      }

      if (displayData.ok && displayData.settings) {
        setDisplaySettings(displayData.settings);
      }
    } catch {
      showToast('Network error while loading categories', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const openCreateModal = () => {
    setEditingCategory(null);
    setFormName('');
    setFormSlug('');
    setFormEyebrow('');
    setFormTagline('');
    setFormDescription('');
    setFormAccent('#B8892D');
    setFormImageUrl('');
    setFormSortOrder(categories.length + 1);
    setFormIsActive(true);
    setFormSeoTitle('');
    setFormSeoDesc('');
    setFormImageFit(displaySettings.defaultImageFit || 'contain');
    setFormImagePosition(displaySettings.defaultImagePosition || 'top');
    setModalOpen(true);
  };

  const openEditModal = (cat: CategoryItem) => {
    const pref = displaySettings.bySlug?.[cat.slug];
    setEditingCategory(cat);
    setFormName(cat.name);
    setFormSlug(cat.slug);
    setFormEyebrow(cat.eyebrow || '');
    setFormTagline(cat.tagline || '');
    setFormDescription(cat.description || '');
    setFormAccent(cat.accent || '#B8892D');
    setFormImageUrl(cat.imageUrl || '');
    setFormSortOrder(cat.sort_order ?? 1);
    setFormIsActive(cat.is_active !== false);
    setFormSeoTitle(cat.seo_title || '');
    setFormSeoDesc(cat.seo_description || '');
    setFormImageFit(pref?.imageFit || displaySettings.defaultImageFit || 'contain');
    setFormImagePosition(pref?.imagePosition || displaySettings.defaultImagePosition || 'top');
    setModalOpen(true);
  };

  const handleNameChange = (name: string) => {
    setFormName(name);
    if (!editingCategory) {
      const generatedSlug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      setFormSlug(generatedSlug);
      setFormEyebrow(name.toUpperCase());
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formSlug.trim()) {
      showToast('Name and URL slug are required', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: formName.trim(),
        slug: formSlug.trim(),
        eyebrow: formEyebrow.trim() || null,
        tagline: formTagline.trim() || null,
        description: formDescription.trim() || null,
        accent: formAccent,
        imageUrl: formImageUrl.trim() || null,
        sort_order: Number(formSortOrder) || 1,
        is_active: formIsActive,
        seo_title: formSeoTitle.trim() || null,
        seo_description: formSeoDesc.trim() || null,
      };

      let res;
      if (editingCategory) {
        res = await fetch(`/api/admin/categories/${editingCategory.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch('/api/admin/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();
      if (res.ok && data.ok) {
        const finalSlug = (data.category?.slug || formSlug).trim();
        // Persist per-category framing preferences in site_settings alongside category record
        try {
          const dispRes = await fetch('/api/admin/categories/display', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              slugPref: {
                slug: finalSlug,
                imageFit: formImageFit,
                imagePosition: formImagePosition,
              },
            }),
          });
          const dispJson = await dispRes.json();
          if (dispRes.ok && dispJson.ok && dispJson.settings) {
            setDisplaySettings(dispJson.settings);
          }
        } catch {
          // Non-blocking fallback: defaults remain valid
        }

        showToast(
          editingCategory ? `Category "${formName}" updated!` : `Category "${formName}" created!`,
          'success'
        );
        setModalOpen(false);
        fetchCategories();
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem('bz_nav_categories_cache_v5');
          } catch {}
          window.dispatchEvent(new Event('bz_categories_updated'));
        }
      } else {
        showToast(data.error?.message || 'Failed to save category', 'error');
      }
    } catch {
      showToast('Network error while saving category', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDisplaySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDisplay(true);
    try {
      const res = await fetch('/api/admin/categories/display', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eyebrow: displaySettings.eyebrow,
          title: displaySettings.title,
          subtitle: displaySettings.subtitle,
          cardAspectRatio: displaySettings.cardAspectRatio,
          defaultImageFit: displaySettings.defaultImageFit,
          defaultImagePosition: displaySettings.defaultImagePosition,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.settings) {
        setDisplaySettings(data.settings);
        showToast('Homepage collections layout & framing saved!', 'success');
      } else {
        showToast(data.error?.message || 'Failed to save display settings', 'error');
      }
    } catch {
      showToast('Network error while saving display settings', 'error');
    } finally {
      setSavingDisplay(false);
    }
  };

  const handleCategoryImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const files = await bufferSelectedFiles(inputEl.files);
    inputEl.value = '';
    if (files.length === 0) return;

    setUploadingImage(true);
    try {
      const uploaded = await uploadAdminImageFile(files[0], 'barakah_categories');
      setFormImageUrl(uploaded.secure_url);
      showToast('Collection image uploaded to Cloudinary!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to upload collection image', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleDelete = async (cat: CategoryItem) => {
    if (!confirm(`Are you sure you want to remove the category "${cat.name}"? Products in this collection will remain safe.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        showToast(`Category "${cat.name}" deleted`, 'success');
        fetchCategories();
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem('bz_nav_categories_cache_v5');
          } catch {}
          window.dispatchEvent(new Event('bz_categories_updated'));
        }
      } else {
        showToast(data.error?.message || 'Could not delete category', 'error');
      }
    } catch {
      showToast('Network error while deleting category', 'error');
    }
  };

  const handleToggleActive = async (cat: CategoryItem) => {
    const newStatus = cat.is_active === false ? true : false;
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: newStatus }),
      });
      if (res.ok) {
        setCategories((prev) =>
          prev.map((c) => (c.id === cat.id ? { ...c, is_active: newStatus } : c))
        );
        showToast(`Category is now ${newStatus ? 'Active' : 'Hidden'}`, 'success');
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem('bz_nav_categories_cache_v5');
          } catch {}
          window.dispatchEvent(new Event('bz_categories_updated'));
        }
      }
    } catch {
      showToast('Failed to toggle status', 'error');
    }
  };

  const filteredCategories = categories.filter((c) => {
    const q = search.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q);
  });

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg shadow-xl text-white text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 ${
            toastMsg.type === 'success' ? 'bg-emerald-700' : 'bg-rose-700'
          }`}
        >
          {toastMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-[#B98725]/15 text-[#B98725] rounded-lg">
              <Layers size={22} />
            </span>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#16140F]">
              Categories & Collections
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#786F5E] mt-1">
            Manage your storefront collection pages, category slugs, headers, accents, and product assignments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setDisplayPanelOpen((prev) => !prev)}
            className={clsx(
              'inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer whitespace-nowrap shrink-0',
              displayPanelOpen
                ? 'bg-[#FAF7F0] border-[#B98725] text-[#8A641A]'
                : 'bg-white border-[#E8DCC2] text-[#16140F] hover:bg-[#FAF7F0]'
            )}
          >
            <SlidersHorizontal size={15} className="shrink-0" />
            <span>Homepage Layout &amp; Framing</span>
          </button>
          <button
            type="button"
            onClick={fetchCategories}
            className="p-2.5 bg-white border border-[#E8DCC2] text-[#786F5E] hover:text-[#16140F] rounded-lg shadow-2xs hover:bg-[#FAF7F0] transition-colors shrink-0 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F3E2E] hover:bg-[#16503c] text-white rounded-lg text-xs font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus size={16} className="shrink-0" />
            <span>Add Collection</span>
          </button>
        </div>
      </div>

      {/* Storefront Collections Layout & Uncropped Framing Controls */}
      {displayPanelOpen && (
        <form
          onSubmit={handleSaveDisplaySettings}
          className="mb-6 p-5 bg-white rounded-xl border border-[#E8DCC2] shadow-sm space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#F0E8D5]">
            <div>
              <h3 className="font-serif text-base font-bold text-[#16140F] m-0 flex items-center gap-2">
                <Sparkles size={16} className="text-[#B98725]" />
                <span>Homepage Collections Section &amp; Global Framing</span>
              </h3>
              <p className="text-xs text-[#786F5E] m-0 mt-0.5">
                Customize the section heading, card aspect ratio, and default image fit so uploaded images are never unexpectedly trimmed.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingDisplay}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F3E2E] hover:bg-[#16503c] text-white rounded-lg text-xs font-bold uppercase tracking-wider shadow-xs cursor-pointer shrink-0 disabled:opacity-60"
            >
              {savingDisplay ? <RefreshCw size={13} className="animate-spin" /> : <Save size={13} />}
              <span>{savingDisplay ? 'Saving...' : 'Save Layout Settings'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#554E41] mb-1">
                Section Eyebrow
              </label>
              <input
                type="text"
                value={displaySettings.eyebrow}
                onChange={(e) =>
                  setDisplaySettings((prev) => ({ ...prev, eyebrow: e.target.value }))
                }
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-lg text-xs text-[#16140F]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#554E41] mb-1">
                Section Heading
              </label>
              <input
                type="text"
                value={displaySettings.title}
                onChange={(e) =>
                  setDisplaySettings((prev) => ({ ...prev, title: e.target.value }))
                }
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-lg text-xs text-[#16140F]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#554E41] mb-1">
                Section Subtitle (Optional Override)
              </label>
              <input
                type="text"
                placeholder="Auto-generates from collection count if blank"
                value={displaySettings.subtitle}
                onChange={(e) =>
                  setDisplaySettings((prev) => ({ ...prev, subtitle: e.target.value }))
                }
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-lg text-xs text-[#16140F]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#554E41] mb-1">
                Card Frame Aspect Ratio
              </label>
              <select
                value={displaySettings.cardAspectRatio}
                onChange={(e) =>
                  setDisplaySettings((prev) => ({
                    ...prev,
                    cardAspectRatio: e.target.value as CardAspectRatio,
                  }))
                }
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-lg text-xs bg-[#FCFAF5] text-[#16140F]"
              >
                <option value="4/5">4:5 Portrait (Tall Studio Card — Recommended)</option>
                <option value="1/1">1:1 Square</option>
                <option value="4/3">4:3 Classic Landscape</option>
                <option value="auto">Auto (Natural Image Height — Zero Crop)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#554E41] mb-1">
                Default Image Framing
              </label>
              <select
                value={displaySettings.defaultImageFit}
                onChange={(e) =>
                  setDisplaySettings((prev) => ({
                    ...prev,
                    defaultImageFit: e.target.value as CategoryImageFit,
                  }))
                }
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-lg text-xs bg-[#FCFAF5] text-[#16140F]"
              >
                <option value="contain">No Crop (Fit Entire Image with Soft Glow)</option>
                <option value="cover">Fill Frame Edge-to-Edge (Cover)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#554E41] mb-1">
                Default Focal Point (Cover Mode)
              </label>
              <select
                value={displaySettings.defaultImagePosition}
                onChange={(e) =>
                  setDisplaySettings((prev) => ({
                    ...prev,
                    defaultImagePosition: e.target.value as CategoryImagePosition,
                  }))
                }
                className="w-full px-3 py-2 border border-[#E8DCC2] rounded-lg text-xs bg-[#FCFAF5] text-[#16140F]"
              >
                <option value="top">Top (Preserve Heads / Bottle Caps)</option>
                <option value="center">Center</option>
                <option value="bottom">Bottom (Preserve Hem / Base)</option>
              </select>
            </div>
          </div>
        </form>
      )}

      {/* Filter and Search */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#786F5E]" />
          <input
            type="text"
            placeholder="Search categories by name or slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#E8DCC2] rounded-lg text-xs text-[#16140F] focus:outline-none focus:border-[#B98725] shadow-2xs"
          />
        </div>
        <span className="text-xs text-[#786F5E] hidden sm:inline">
          Total: <strong>{filteredCategories.length}</strong> collections
        </span>
      </div>

      {/* Categories Table / Card Grid */}
      <div className="bg-white rounded-xl border border-[#E8DCC2] shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 text-center text-[#786F5E] flex flex-col items-center justify-center gap-2">
            <RefreshCw size={24} className="animate-spin text-[#B98725]" />
            <span className="text-xs">Loading collections...</span>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="py-16 text-center text-[#786F5E]">
            <FolderPlus size={36} className="mx-auto text-stone-300 mb-2" />
            <p className="text-sm font-semibold text-[#16140F]">No collections found</p>
            <p className="text-xs text-[#786F5E] max-w-sm mx-auto mb-4">
              Get started by creating your first custom collection or adjust your search filter.
            </p>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F3E2E] text-white rounded-lg text-xs font-bold uppercase tracking-wider"
            >
              <Plus size={14} />
              <span>Create Collection</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F0] border-b border-[#E8DCC2] text-[#786F5E] font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-3 w-12 text-center whitespace-nowrap">Order</th>
                  <th className="py-3 px-3 w-18 whitespace-nowrap">Preview</th>
                  <th className="py-3 px-4 min-w-[230px]">Collection</th>
                  <th className="py-3 px-3 whitespace-nowrap">URL Slug</th>
                  <th className="py-3 px-3 whitespace-nowrap">Framing</th>
                  <th className="py-3 px-3 whitespace-nowrap">Accent</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Products</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Status</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DCC2]/60">
                {filteredCategories.map((cat) => {
                  const frame = resolveCategoryCardFrame(cat.slug, displaySettings);
                  return (
                  <tr key={cat.id} className="hover:bg-[#FAF7F0]/40 transition-colors">
                    <td className="py-3.5 px-3 text-center font-bold text-stone-400 whitespace-nowrap">
                      {cat.sort_order ?? 0}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="w-12 h-14 rounded-md overflow-hidden bg-[#f4eee3] border border-[#E8DCC2] flex items-center justify-center shrink-0">
                        <img
                          src={cat.imageUrl || '/images/home/barakah_hero_new.jpg'}
                          alt={cat.name}
                          className={clsx(
                            'w-full h-full',
                            frame.imageFit === 'cover' ? `object-cover ${frame.positionClass}` : 'object-contain'
                          )}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div>
                        {cat.eyebrow && (
                          <span className="text-[9.5px] font-bold tracking-[1.5px] text-[#8A641A] uppercase block mb-0.5">
                            {cat.eyebrow}
                          </span>
                        )}
                        <span className="font-serif font-bold text-sm text-[#16140F] block">
                          {cat.name}
                        </span>
                        {cat.description && (
                          <p className="text-[11px] text-[#786F5E] line-clamp-1 max-w-sm m-0 mt-0.5">
                            {cat.description}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <Link
                        href={`/${cat.slug}`}
                        target="_blank"
                        className="font-mono text-[11px] text-[#0F3E2E] hover:text-[#B98725] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <span>/{cat.slug}</span>
                        <ExternalLink size={11} className="shrink-0" />
                      </Link>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-1 rounded bg-[#FAF7F0] border border-[#E8DCC2] text-[10.5px] font-semibold text-[#554E41] whitespace-nowrap">
                        {frame.isAutoAspect
                          ? 'Auto Ratio'
                          : frame.imageFit === 'contain'
                          ? 'No Crop'
                          : `Cover (${frame.imagePosition})`}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <span
                          className="w-4 h-4 rounded-full border border-stone-300 shadow-2xs shrink-0"
                          style={{ backgroundColor: cat.accent || '#B8892D' }}
                        />
                        <span className="font-mono text-[10px] text-stone-500">{cat.accent}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <Link
                        href={`/admin/products?category=${cat.slug}`}
                        className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-[#FAF7F0] text-stone-800 border border-[#E8DCC2] hover:bg-[#F2ECE1] transition-colors no-underline"
                      >
                        {cat.productCount ?? 0}
                      </Link>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(cat)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                          cat.is_active !== false
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
                        }`}
                      >
                        {cat.is_active !== false ? (
                          <>
                            <CheckCircle2 size={12} />
                            <span>Active</span>
                          </>
                        ) : (
                          <>
                            <XCircle size={12} />
                            <span>Hidden</span>
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/${cat.slug}`}
                          target="_blank"
                          className="p-1.5 text-stone-500 hover:text-[#0F3E2E] hover:bg-white rounded-md transition-colors"
                          title="View live collection page"
                        >
                          <Eye size={15} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditModal(cat)}
                          className="p-1.5 text-stone-500 hover:text-[#B98725] hover:bg-white rounded-md transition-colors cursor-pointer"
                          title="Edit collection"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(cat)}
                          className="p-1.5 text-stone-500 hover:text-rose-600 hover:bg-white rounded-md transition-colors cursor-pointer"
                          title="Delete collection"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Category Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto border border-[#E8DCC2] shadow-2xl">
            <div className="p-6 border-b border-[#E8DCC2] flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#16140F]">
                  {editingCategory ? 'Edit Collection' : 'Create New Collection'}
                </h3>
                <p className="text-xs text-[#786F5E] m-0 mt-0.5">
                  Configure the collection name, image upload, uncropped framing, luxury styling, and description.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-md"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
              {/* Name & Slug */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
                    Collection Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Barakah Luxury Attars"
                    value={formName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E8DCC2] rounded-lg text-xs text-[#16140F] focus:outline-none focus:border-[#B98725]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
                    URL Route Slug *
                  </label>
                  <div className="flex">
                    <span className="px-2.5 py-2 bg-[#FAF7F0] border border-r-0 border-[#E8DCC2] text-xs text-[#786F5E] rounded-l-lg font-mono">
                      /
                    </span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. attars"
                      value={formSlug}
                      onChange={(e) => setFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                      className="w-full px-3 py-2 border border-[#E8DCC2] rounded-r-lg text-xs font-mono text-[#16140F] focus:outline-none focus:border-[#B98725]"
                    />
                  </div>
                </div>
              </div>

              {/* Eyebrow Label & Sort Order */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
                    Eyebrow / Category Tag
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. PURE ESSENTIAL OILS"
                    value={formEyebrow}
                    onChange={(e) => setFormEyebrow(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E8DCC2] rounded-lg text-xs text-[#16140F] focus:outline-none focus:border-[#B98725]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
                    Display Order
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formSortOrder}
                    onChange={(e) => setFormSortOrder(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-2 border border-[#E8DCC2] rounded-lg text-xs text-[#16140F] focus:outline-none focus:border-[#B98725]"
                  />
                </div>
              </div>

              {/* Tagline */}
              <div>
                <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
                  Tagline (Subtitle)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Curated royal botanical fragrances and non-alcoholic perfumes"
                  value={formTagline}
                  onChange={(e) => setFormTagline(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E8DCC2] rounded-lg text-xs text-[#16140F] focus:outline-none focus:border-[#B98725]"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1">
                  Editorial Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Appears on the collection header page and SEO descriptions..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E8DCC2] rounded-lg text-xs text-[#16140F] focus:outline-none focus:border-[#B98725]"
                />
              </div>

              {/* Accent Color Preset Picker */}
              <div>
                <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider mb-1.5">
                  Collection Accent Color
                </label>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {PRESET_ACCENTS.map((item) => (
                    <button
                      key={item.color}
                      type="button"
                      onClick={() => setFormAccent(item.color)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-all ${
                        formAccent === item.color
                          ? 'border-[#0F3E2E] bg-[#FAF7F0] font-bold text-[#0F3E2E] ring-1 ring-[#0F3E2E]'
                          : 'border-stone-200 text-stone-600 hover:border-stone-400'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={formAccent}
                    onChange={(e) => setFormAccent(e.target.value)}
                    className="w-8 h-8 rounded border border-[#E8DCC2] cursor-pointer p-0.5"
                  />
                  <input
                    type="text"
                    value={formAccent}
                    onChange={(e) => setFormAccent(e.target.value)}
                    className="w-28 px-2 py-1 border border-[#E8DCC2] rounded text-xs font-mono"
                  />
                </div>
              </div>

              {/* Collection Hero / Card Image Upload + Framing */}
              <div className="space-y-3 p-4 rounded-xl bg-[#FAF7F0] border border-[#E8DCC2]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-[#16140F] uppercase tracking-wider">
                    Collection Card &amp; Banner Image
                  </label>
                  <label className="inline-flex items-center gap-1.5 bg-[#0F3E2E] hover:bg-[#16503c] text-white px-3 py-1.5 rounded-md text-[11px] font-bold uppercase tracking-wider cursor-pointer shadow-2xs">
                    <Upload size={13} />
                    <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingImage}
                      onChange={handleCategoryImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <input
                  type="text"
                  placeholder="/images/home/products/oil_500ml_a.jpg or Cloudinary URL"
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E8DCC2] rounded-lg text-xs font-mono text-[#16140F] focus:outline-none focus:border-[#B98725]"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#554E41] uppercase tracking-wider mb-1">
                      Image Framing (Prevent Trimming)
                    </label>
                    <select
                      value={formImageFit}
                      onChange={(e) => setFormImageFit(e.target.value as CategoryImageFit)}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#E8DCC2] rounded-md text-xs text-[#16140F]"
                    >
                      <option value="contain">No Crop — Fit Entire Image</option>
                      <option value="cover">Fill Frame Edge-to-Edge</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold text-[#554E41] uppercase tracking-wider mb-1">
                      Focal Alignment (Cover Mode)
                    </label>
                    <select
                      value={formImagePosition}
                      onChange={(e) => setFormImagePosition(e.target.value as CategoryImagePosition)}
                      disabled={formImageFit === 'contain'}
                      className="w-full px-2.5 py-1.5 bg-white border border-[#E8DCC2] rounded-md text-xs text-[#16140F] disabled:opacity-50"
                    >
                      <option value="top">Top (Preserve Heads / Bottle Neck)</option>
                      <option value="center">Center</option>
                      <option value="bottom">Bottom (Preserve Lower Half)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Is Active Toggle */}
              <div className="pt-1">
                <label className="inline-flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="w-4 h-4 text-[#0F3E2E] rounded border-[#E8DCC2] focus:ring-[#B98725]"
                  />
                  <span className="text-xs font-bold text-[#16140F]">
                    Publish on Storefront (Active)
                  </span>
                </label>
              </div>
              </div>

              {/* Right Column: Live Storefront Card Preview */}
              <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A641A] block">
                    Live Storefront Card Preview
                  </span>
                  {(() => {
                    const previewFrame = resolveCategoryCardFrame(formSlug || '__preview__', {
                      ...displaySettings,
                      bySlug: {
                        ...(displaySettings.bySlug || {}),
                        [formSlug || '__preview__']: {
                          imageFit: formImageFit,
                          imagePosition: formImagePosition,
                        },
                      },
                    });
                    const previewImg = formImageUrl.trim() || '/images/home/barakah_hero_new.jpg';

                    return (
                      <div className="bg-white rounded-xl overflow-hidden border border-[#EADFC8] shadow-md flex flex-col">
                        <CategoryCardImage
                          imgUrl={previewImg}
                          alt={formName || 'Preview'}
                          frame={previewFrame}
                          hoverZoom={false}
                        />
                        <div className="p-4 space-y-1.5">
                          <span className="text-[9px] font-bold tracking-[1.8px] text-[#b98725] uppercase block">
                            {formEyebrow || (formName ? formName.toUpperCase() : 'COLLECTION TAG')}
                          </span>
                          <h4 className="font-serif font-bold text-base text-[#2c2214] m-0">
                            {formName || 'Collection Title'}
                          </h4>
                          <p className="text-[11.5px] text-[#6d614f] line-clamp-3 m-0">
                            {formDescription || formTagline || 'Your collection description appears here.'}
                          </p>
                          <span className="inline-block pt-1 text-[10px] font-bold tracking-[1.2px] uppercase text-[#b98725]">
                            EXPLORE COLLECTION &rarr;
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Action Buttons */}
                <div className="pt-4 border-t border-[#E8DCC2] flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 border border-[#E8DCC2] hover:bg-[#FAF7F0] text-stone-700 rounded-lg text-xs font-semibold transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || uploadingImage}
                    className="px-5 py-2 bg-[#0F3E2E] hover:bg-[#16503c] text-white rounded-lg text-xs font-bold uppercase tracking-wider shadow-sm transition-all flex items-center gap-2 disabled:opacity-60"
                  >
                    {saving && <RefreshCw size={13} className="animate-spin" />}
                    <span>{editingCategory ? 'Update Collection' : 'Create Collection'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
