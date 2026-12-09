'use client';

import React, { useState } from 'react';
import {
  Upload,
  Star,
  Check,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Palette,
  Plus,
} from 'lucide-react';
import { ColorOptionItem, EditableVariant, suggestColorHex } from '@/lib/catalog/variant-builder';

export interface EditableImage {
  id: string;
  storage_path: string;
  cloudinary_public_id?: string | null;
  alt: string;
  is_primary: boolean;
  sort_order: number;
  color?: string | null;
  variant_id?: string | null;
}

interface ColorWiseMediaEditorProps {
  productName: string;
  images: EditableImage[];
  onChangeImages: React.Dispatch<React.SetStateAction<EditableImage[]>>;
  colours: ColorOptionItem[];
  onAddColour?: (colour: ColorOptionItem) => void;
  variants: EditableVariant[];
}

export const ColorWiseMediaEditor: React.FC<ColorWiseMediaEditorProps> = ({
  productName,
  images,
  onChangeImages,
  colours,
  onAddColour,
  variants,
}) => {
  const [urlInputs, setUrlInputs] = useState<Record<string, string>>({});
  const [uploadingBucket, setUploadingBucket] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [quickColorName, setQuickColorName] = useState('');
  const [quickColorHex, setQuickColorHex] = useState('#8B1E2B');

  const uploadViaServer = async (file: File, folder: string) => {
    const serverForm = new FormData();
    serverForm.append('file', file, file.name || 'product.jpg');
    serverForm.append('folder', folder);

    const res = await fetch('/api/admin/uploads', {
      method: 'POST',
      body: serverForm,
    });
    const data = await res.json();
    if (!res.ok || !data?.ok || !data?.secure_url) {
      throw new Error(data?.error?.message || `Server upload failed (${res.status})`);
    }
    return {
      secure_url: data.secure_url as string,
      public_id: (data.public_id as string) || null,
    };
  };

  const uploadViaDirectCloudinary = async (file: File, folder: string) => {
    const sigRes = await fetch('/api/admin/uploads/signature', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folder }),
    });
    const sigData = await sigRes.json();
    if (!sigRes.ok || sigData?.ok === false) {
      throw new Error(sigData?.error?.message || 'Failed to get upload signature');
    }

    if (sigData.isMock) {
      return {
        secure_url: URL.createObjectURL(file),
        public_id: `dev_${file.name}`,
      };
    }

    const formData = new FormData();
    formData.append('file', file, file.name || 'product.jpg');

    if (sigData.signature && sigData.apiKey && sigData.timestamp) {
      formData.append('api_key', sigData.apiKey);
      formData.append('timestamp', String(sigData.timestamp));
      formData.append('signature', sigData.signature);
      formData.append('folder', sigData.folder || folder);
    } else if (sigData.uploadPreset) {
      formData.append('upload_preset', sigData.uploadPreset);
    }

    const uploadRes = await fetch(
      `https://api.cloudinary.com/v1_1/${sigData.cloudName}/image/upload`,
      { method: 'POST', body: formData }
    );
    const uploaded = await uploadRes.json();

    if (!uploadRes.ok || uploaded?.error || !uploaded?.secure_url) {
      throw new Error(uploaded?.error?.message || `Cloudinary HTTP ${uploadRes.status}`);
    }

    return {
      secure_url: uploaded.secure_url as string,
      public_id: (uploaded.public_id as string) || null,
    };
  };

  const uploadToCloudinary = async (files: File[], targetColor: string | null) => {
    if (!files || files.length === 0) return;
    const bucketKey = targetColor || '__SHARED__';
    setUploadingBucket(bucketKey);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const folder = 'barakah_products';
      let uploadedCount = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        let result: { secure_url: string; public_id: string | null };

        // Prefer same-origin server upload for files <= 4 MB (bypasses browser shields/CORS),
        // falling back to direct signed Cloudinary upload (and vice versa for > 4 MB).
        if (file.size <= 4 * 1024 * 1024) {
          try {
            result = await uploadViaServer(file, folder);
          } catch {
            result = await uploadViaDirectCloudinary(file, folder);
          }
        } else {
          try {
            result = await uploadViaDirectCloudinary(file, folder);
          } catch {
            result = await uploadViaServer(file, folder);
          }
        }

        onChangeImages((prev) => [
          ...prev,
          {
            id: `img_${Date.now()}_${i}`,
            storage_path: result.secure_url,
            cloudinary_public_id: result.public_id,
            alt: targetColor
              ? `${productName || 'Barakah Product'} (${targetColor})`
              : productName || 'Barakah Product',
            is_primary: prev.length === 0 && i === 0,
            sort_order: prev.length + i,
            color: targetColor,
            variant_id: null,
          },
        ]);
        uploadedCount += 1;
      }

      if (uploadedCount > 0) {
        setUploadSuccess(
          `Uploaded ${uploadedCount} photo${uploadedCount > 1 ? 's' : ''} to ${
            targetColor || 'Shared Photos'
          }.`
        );
      }
    } catch (err: any) {
      const msg = err?.message || 'Unknown upload error';
      setUploadError(msg);
    } finally {
      setUploadingBucket(null);
    }
  };

  const addUrlToBucket = (targetColor: string | null) => {
    const bucketKey = targetColor || '__SHARED__';
    const rawUrl = (urlInputs[bucketKey] || '').trim();
    if (!rawUrl) return;
    onChangeImages((prev) => [
      ...prev,
      {
        id: `img_${Date.now()}`,
        storage_path: rawUrl,
        cloudinary_public_id: null,
        alt: targetColor
          ? `${productName || 'Product'} (${targetColor})`
          : productName || 'Product image',
        is_primary: prev.length === 0,
        sort_order: prev.length,
        color: targetColor,
        variant_id: null,
      },
    ]);
    setUrlInputs((prev) => ({ ...prev, [bucketKey]: '' }));
  };

  const setPrimaryThumbnail = (imgId: string) => {
    onChangeImages((prev) =>
      prev.map((img) => ({
        ...img,
        is_primary: img.id === imgId,
      }))
    );
  };

  const removeImage = (imgId: string) => {
    onChangeImages((prev) => {
      const filtered = prev.filter((img) => img.id !== imgId);
      if (filtered.length > 0 && !filtered.some((img) => img.is_primary)) {
        filtered[0].is_primary = true;
      }
      return filtered.map((img, i) => ({ ...img, sort_order: i }));
    });
  };

  const moveImage = (imgId: string, dir: -1 | 1) => {
    onChangeImages((prev) => {
      const idx = prev.findIndex((img) => img.id === imgId);
      if (idx === -1) return prev;
      const targetIdx = idx + dir;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy.map((img, i) => ({ ...img, sort_order: i }));
    });
  };

  const handleQuickAddColor = () => {
    const clean = quickColorName.trim();
    if (!clean || !onAddColour) return;
    onAddColour({ name: clean, hex: quickColorHex });
    setQuickColorName('');
  };

  // Combine colours from option axes + any image.color tags that already exist
  const allColors: ColorOptionItem[] = [...colours];
  for (const img of images) {
    if (img.color && !allColors.some((c) => c.name.toLowerCase() === img.color!.toLowerCase())) {
      allColors.push({ name: img.color, hex: suggestColorHex(img.color) });
    }
  }

  const renderBucket = (
    title: string,
    subtitle: string,
    targetColor: string | null,
    swatchHex?: string
  ) => {
    const bucketKey = targetColor || '__SHARED__';
    const bucketImages = images.filter((img) =>
      targetColor ? img.color === targetColor : !img.color
    );
    const isUploading = uploadingBucket === bucketKey;

    return (
      <div
        key={bucketKey}
        className="bg-white p-5 rounded-xl border border-[#E8DCC2] shadow-sm space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F0E8D5]">
          <div className="flex items-center gap-2.5">
            {swatchHex ? (
              <span
                className="w-5 h-5 rounded-full border border-black/20 shrink-0 shadow-2xs"
                style={{ backgroundColor: swatchHex }}
              />
            ) : (
              <Palette size={18} className="text-[#B98725] shrink-0" />
            )}
            <div>
              <h4 className="font-serif font-bold text-base text-[#16140F] m-0">
                {title} ({bucketImages.length})
              </h4>
              <p className="text-xs text-[#786F5E] m-0">{subtitle}</p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 bg-[#0F3E2E] hover:bg-[#16503c] text-white px-4 py-2 rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer shadow-sm transition-all shrink-0">
            <Upload size={14} />
            <span>
              {isUploading
                ? 'Uploading...'
                : targetColor
                ? `Upload ${targetColor} Photos`
                : 'Upload Shared Photos'}
            </span>
            <input
              type="file"
              multiple
              accept="image/*"
              onChange={async (e) => {
                const inputEl = e.currentTarget;
                const rawFiles = inputEl.files ? Array.from(inputEl.files) : [];
                if (rawFiles.length === 0) return;

                try {
                  // Buffer bytes into memory BEFORE clearing inputEl.value so the browser
                  // never loses access to the disk file handle during async upload.
                  const safeFiles = await Promise.all(
                    rawFiles.map(async (f) => {
                      const buf = await f.arrayBuffer();
                      return new File([buf], f.name || 'product.jpg', {
                        type: f.type || 'image/jpeg',
                        lastModified: f.lastModified,
                      });
                    })
                  );
                  inputEl.value = '';
                  await uploadToCloudinary(safeFiles, targetColor);
                } catch (err: any) {
                  inputEl.value = '';
                  setUploadError(err?.message || 'Could not read selected image file.');
                }
              }}
              disabled={Boolean(uploadingBucket)}
              className="hidden"
            />
          </label>
        </div>

        {/* Paste URL for this bucket */}
        <div className="flex gap-2">
          <input
            type="url"
            placeholder={
              targetColor
                ? `Paste image URL for ${targetColor} (https://...)`
                : 'Paste shared image URL (https://...)'
            }
            value={urlInputs[bucketKey] || ''}
            onChange={(e) =>
              setUrlInputs((prev) => ({ ...prev, [bucketKey]: e.target.value }))
            }
            className="flex-1 px-3 py-1.5 border border-[#E8DCC2] rounded-md text-xs bg-[#FCFAF5] text-[#16140F]"
          />
          <button
            type="button"
            onClick={() => addUrlToBucket(targetColor)}
            className="px-3.5 py-1.5 bg-[#B98725] hover:bg-[#a6771d] text-white rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            Add URL
          </button>
        </div>

        {bucketImages.length === 0 ? (
          <div className="p-5 border border-dashed border-[#E8DCC2] rounded-lg text-center text-xs text-[#786F5E] bg-[#FCFAF5]">
            {targetColor
              ? `No photos assigned to "${targetColor}" yet. Upload or paste URLs above.`
              : 'No shared photos yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {bucketImages.map((img) => (
              <div
                key={img.id}
                className={`rounded-lg border overflow-hidden bg-white shadow-sm transition-all relative ${
                  img.is_primary
                    ? 'border-[#B98725] ring-2 ring-[#B98725]/30'
                    : 'border-[#E8DCC2]'
                }`}
              >
                <div className="h-44 bg-[#FAF7F0] relative overflow-hidden flex items-center justify-center">
                  <img
                    src={img.storage_path}
                    alt={img.alt || 'Preview'}
                    className="w-full h-full object-cover"
                  />
                  {img.is_primary && (
                    <div className="absolute top-2 left-2 bg-[#B98725] text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-sm flex items-center gap-1 uppercase tracking-wider">
                      <Star size={11} className="fill-white" />
                      <span>Thumbnail</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(img.id)}
                    className="absolute top-2 right-2 bg-black/60 hover:bg-rose-700 text-white p-1 rounded-full transition-colors cursor-pointer"
                    title="Remove image"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div className="p-3 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveImage(img.id, -1)}
                      className="p-1.5 rounded border border-[#E8DCC2] bg-[#FAF7F0] hover:bg-[#EFE6D2] text-[#554E41] cursor-pointer"
                      title="Move earlier"
                    >
                      <ArrowLeft size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrimaryThumbnail(img.id)}
                      className={`flex-1 py-1 px-2 rounded text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                        img.is_primary
                          ? 'bg-[#B98725]/15 text-[#8F6616] border border-[#B98725]/40'
                          : 'bg-[#FAF7F0] text-[#554E41] hover:bg-[#E8DCC2]/50'
                      }`}
                    >
                      {img.is_primary ? <Check size={12} /> : null}
                      <span>{img.is_primary ? 'Thumbnail' : 'Set Main'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => moveImage(img.id, 1)}
                      className="p-1.5 rounded border border-[#E8DCC2] bg-[#FAF7F0] hover:bg-[#EFE6D2] text-[#554E41] cursor-pointer"
                      title="Move later"
                    >
                      <ArrowRight size={12} />
                    </button>
                  </div>

                  {/* Reassign Colour */}
                  <div>
                    <label className="block text-[10px] font-semibold text-[#786F5E] uppercase mb-0.5">
                      Move to Colour / Shared
                    </label>
                    <select
                      value={img.color || ''}
                      onChange={(e) => {
                        const val = e.target.value || null;
                        onChangeImages((prev) =>
                          prev.map((item) =>
                            item.id === img.id ? { ...item, color: val } : item
                          )
                        );
                      }}
                      className="w-full px-2 py-1 border border-[#E8DCC2] rounded text-[11px] bg-[#FCFAF5]"
                    >
                      <option value="">Shared (All Colours)</option>
                      {allColors.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Optional Specific Variant */}
                  {variants.length > 1 && (
                    <div>
                      <label className="block text-[10px] font-semibold text-[#786F5E] uppercase mb-0.5">
                        Specific Variant (Optional)
                      </label>
                      <select
                        value={img.variant_id || ''}
                        onChange={(e) => {
                          const val = e.target.value || null;
                          onChangeImages((prev) =>
                            prev.map((item) =>
                              item.id === img.id ? { ...item, variant_id: val } : item
                            )
                          );
                        }}
                        className="w-full px-2 py-1 border border-[#E8DCC2] rounded text-[11px] bg-[#FCFAF5]"
                      >
                        <option value="">All Sizes / Packs in this Colour</option>
                        {variants
                          .filter((v) => !img.color || v.option_values?.['Colour'] === img.color)
                          .map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.label}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}

                  {/* Alt Text */}
                  <div>
                    <label className="block text-[10px] font-semibold text-[#786F5E] uppercase mb-0.5">
                      Image Alt Text (SEO)
                    </label>
                    <input
                      type="text"
                      value={img.alt}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeImages((prev) =>
                          prev.map((item) => (item.id === img.id ? { ...item, alt: val } : item))
                        );
                      }}
                      placeholder="e.g. Front view"
                      className="w-full px-2 py-1 border border-[#E8DCC2] rounded text-[11px] bg-[#FCFAF5]"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Quick Add Colour inside Media Tab */}
      <div className="bg-white p-5 rounded-xl border border-[#E8DCC2] shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-serif font-bold text-base text-[#16140F] m-0">
              Colour-Wise &amp; Shared Media Galleries ({images.length} total photos)
            </h3>
            <p className="text-xs text-[#786F5E] m-0 mt-0.5">
              Upload separate photos into each colour section below. Customers see that colour&apos;s photos automatically when they click a colour swatch.
            </p>
          </div>
        </div>

        {onAddColour && (
          <div className="pt-2 border-t border-[#F0E8D5] flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#554E41] mr-1">
              Add Colour Bucket:
            </span>
            <input
              type="color"
              value={quickColorHex}
              onChange={(e) => setQuickColorHex(e.target.value)}
              className="w-8 h-8 rounded border border-[#E8DCC2] p-0.5 bg-white cursor-pointer"
              title="Choose swatch colour"
            />
            <input
              type="text"
              value={quickColorName}
              onChange={(e) => {
                setQuickColorName(e.target.value);
                setQuickColorHex(suggestColorHex(e.target.value));
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleQuickAddColor();
                }
              }}
              placeholder="e.g. Emerald Green, Maroon..."
              className="px-3 py-1.5 border border-[#E8DCC2] rounded-md text-xs bg-[#FCFAF5] text-[#16140F] min-w-[200px]"
            />
            <button
              type="button"
              onClick={handleQuickAddColor}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#0F3E2E] hover:bg-[#16503c] text-white rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              <Plus size={13} />
              <span>Add Colour Section</span>
            </button>
          </div>
        )}

        {uploadSuccess && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-md text-xs flex items-center justify-between gap-2">
            <span>{uploadSuccess}</span>
            <button
              type="button"
              onClick={() => setUploadSuccess(null)}
              className="text-emerald-800 font-bold underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {uploadError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-md text-xs flex items-center justify-between gap-2">
            <span>Upload error: {uploadError}</span>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="text-red-700 font-bold underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Per-Colour Upload & Gallery Buckets */}
      {allColors.map((col) =>
        renderBucket(
          `${col.name} — Colour Photos`,
          `Shown automatically when a customer selects "${col.name}" on the product page.`,
          col.name,
          col.hex
        )
      )}

      {/* Shared / Default Upload & Gallery Bucket */}
      {renderBucket(
        allColors.length > 0 ? 'Shared Photos (Shown for All Colours)' : 'Product Gallery Photos',
        allColors.length > 0
          ? 'Shown alongside every colour (e.g. packaging, size chart, or close-up detail shots).'
          : 'Upload product photos via Cloudinary CDN or paste URLs. Mark one as Primary Thumbnail.',
        null
      )}
    </div>
  );
};
