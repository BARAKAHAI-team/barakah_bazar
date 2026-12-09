'use client';

import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Sparkles,
  Palette,
  Ruler,
  Package,
  RefreshCw,
} from 'lucide-react';
import {
  ColorOptionItem,
  EditableVariant,
  PRESET_APPAREL_SIZES,
  PRESET_BANGLE_SIZES,
  PRESET_PACK_SIZES,
  generateVariantMatrix,
  suggestColorHex,
} from '@/lib/catalog/variant-builder';

interface VariantMatrixEditorProps {
  productSlug: string;
  variants: EditableVariant[];
  onChangeVariants: React.Dispatch<React.SetStateAction<EditableVariant[]>>;
  useColour: boolean;
  onToggleColour: (val: boolean) => void;
  useSize: boolean;
  onToggleSize: (val: boolean) => void;
  usePackSize: boolean;
  onTogglePackSize: (val: boolean) => void;
  colours: ColorOptionItem[];
  onChangeColours: React.Dispatch<React.SetStateAction<ColorOptionItem[]>>;
  sizes: string[];
  onChangeSizes: React.Dispatch<React.SetStateAction<string[]>>;
  packSizes: string[];
  onChangePackSizes: React.Dispatch<React.SetStateAction<string[]>>;
}

export const VariantMatrixEditor: React.FC<VariantMatrixEditorProps> = ({
  productSlug,
  variants,
  onChangeVariants,
  useColour,
  onToggleColour,
  useSize,
  onToggleSize,
  usePackSize,
  onTogglePackSize,
  colours,
  onChangeColours,
  sizes,
  onChangeSizes,
  packSizes,
  onChangePackSizes,
}) => {
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#8B1E2B');
  const [customSize, setCustomSize] = useState('');
  const [customPack, setCustomPack] = useState('');

  // Bulk apply controls
  const [skuPrefix, setSkuPrefix] = useState<string>(() => {
    const firstSku = variants[0]?.sku || '';
    const parts = firstSku.split('-');
    if (parts.length >= 2) {
      return parts.slice(0, Math.min(2, parts.length - 1)).join('-');
    }
    return productSlug ? `BZ-${productSlug.toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 12)}` : 'BZ-PROD';
  });
  const [bulkScope, setBulkScope] = useState<string>('ALL');
  const [bulkPrice, setBulkPrice] = useState<string>('');
  const [bulkMrp, setBulkMrp] = useState<string>('');
  const [bulkStock, setBulkStock] = useState<string>('');

  const handleAddColour = () => {
    const clean = newColorName.trim();
    if (!clean) return;
    if (colours.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
      setNewColorName('');
      return;
    }
    const updatedColours = [...colours, { name: clean, hex: newColorHex }];
    onChangeColours(updatedColours);
    if (!useColour) onToggleColour(true);
    setNewColorName('');
  };

  const handleRemoveColour = (name: string) => {
    onChangeColours((prev) => prev.filter((c) => c.name !== name));
  };

  const toggleSizeChip = (sz: string) => {
    if (!useSize) onToggleSize(true);
    onChangeSizes((prev) =>
      prev.includes(sz) ? prev.filter((s) => s !== sz) : [...prev, sz]
    );
  };

  const handleAddCustomSize = () => {
    const clean = customSize.trim();
    if (!clean) return;
    if (!useSize) onToggleSize(true);
    if (!sizes.includes(clean)) {
      onChangeSizes((prev) => [...prev, clean]);
    }
    setCustomSize('');
  };

  const togglePackChip = (pk: string) => {
    if (!usePackSize) onTogglePackSize(true);
    onChangePackSizes((prev) =>
      prev.includes(pk) ? prev.filter((p) => p !== pk) : [...prev, pk]
    );
  };

  const handleAddCustomPack = () => {
    const clean = customPack.trim();
    if (!clean) return;
    if (!usePackSize) onTogglePackSize(true);
    if (!packSizes.includes(clean)) {
      onChangePackSizes((prev) => [...prev, clean]);
    }
    setCustomPack('');
  };

  const handleSyncMatrix = () => {
    const activeColours = useColour ? colours : [];
    const activeSizes = useSize ? sizes : [];
    const activePacks = usePackSize ? packSizes : [];

    if (activeColours.length === 0 && activeSizes.length === 0 && activePacks.length === 0) {
      alert('Add at least one Colour, Size, or Pack Size before generating the matrix (or edit the single variant row directly below).');
      return;
    }

    const base = variants[0];
    const generated = generateVariantMatrix({
      productSlug: skuPrefix.trim() || productSlug || 'PROD',
      colours: activeColours,
      sizes: activeSizes,
      packSizes: activePacks,
      existingVariants: variants,
      defaultPriceRupees: base?.priceRupees || 999,
      defaultComparePriceRupees:
        base?.comparePriceRupees === '' || base?.comparePriceRupees === undefined
          ? ''
          : Number(base.comparePriceRupees),
      defaultStock: base?.stock ?? 10,
    });

    if (generated.length > 0) {
      onChangeVariants(generated);
    }
  };

  const handleBulkApply = () => {
    const parsedPrice = bulkPrice !== '' ? Number(bulkPrice) : null;
    const parsedMrp = bulkMrp !== '' ? Number(bulkMrp) : null;
    const parsedStock = bulkStock !== '' ? Number(bulkStock) : null;

    if (parsedPrice === null && parsedMrp === null && parsedStock === null) return;

    onChangeVariants((prev) =>
      prev.map((v) => {
        if (bulkScope !== 'ALL') {
          const ov = v.option_values || {};
          if (ov['Colour'] !== bulkScope && ov['Size'] !== bulkScope && ov['Pack size'] !== bulkScope) {
            return v;
          }
        }
        return {
          ...v,
          priceRupees: parsedPrice !== null && parsedPrice > 0 ? parsedPrice : v.priceRupees,
          comparePriceRupees: parsedMrp !== null ? (parsedMrp > 0 ? parsedMrp : '') : v.comparePriceRupees,
          stock: parsedStock !== null && parsedStock >= 0 ? parsedStock : v.stock,
        };
      })
    );
  };

  const handleApplySkuPrefix = () => {
    const cleanPrefix = skuPrefix.trim().toUpperCase().replace(/[^A-Z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!cleanPrefix) return;
    const used = new Set<string>();
    onChangeVariants((prev) =>
      prev.map((v, idx) => {
        const ov = v.option_values || {};
        const suffixParts = [ov['Size'], ov['Pack size'], ov['Colour'], !ov['Size'] && !ov['Pack size'] && !ov['Colour'] ? v.label : null]
          .filter(Boolean)
          .map((part) => String(part).toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, ''));
        const baseSku = suffixParts.length > 0 ? `${cleanPrefix}-${suffixParts.join('-')}` : `${cleanPrefix}-${idx + 1}`;
        let uniqueSku = baseSku;
        let n = 2;
        while (used.has(uniqueSku)) {
          uniqueSku = `${baseSku}-${n++}`;
        }
        used.add(uniqueSku);
        return { ...v, sku: uniqueSku };
      })
    );
  };

  const addManualVariant = () => {
    onChangeVariants((prev) => [
      ...prev,
      {
        id: `var_${Date.now()}_${prev.length + 1}`,
        label: `Option ${prev.length + 1}`,
        sku: `${(productSlug || 'PROD').toUpperCase()}-${prev.length + 1}`,
        priceRupees: prev[0]?.priceRupees || 999,
        comparePriceRupees: prev[0]?.comparePriceRupees ?? '',
        stock: 10,
        netQuantity: '',
        netUnit: 'piece',
        option_values: {},
        is_active: true,
      },
    ]);
  };

  const removeVariant = (idx: number) => {
    if (variants.length <= 1) {
      alert('Product must have at least one variant.');
      return;
    }
    onChangeVariants((prev) => prev.filter((_, i) => i !== idx));
  };

  const bulkScopeValues = Array.from(
    new Set([
      ...colours.map((c) => c.name),
      ...sizes,
      ...packSizes,
    ])
  );

  return (
    <div className="space-y-6">
      {/* Option Dimensions Builder */}
      <div className="bg-white p-6 rounded-xl border border-[#E8DCC2] shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8DCC2]">
          <div>
            <h3 className="font-serif font-bold text-base text-[#16140F] m-0 flex items-center gap-2">
              <Sparkles size={16} className="text-[#B98725]" />
              <span>1. Option Dimensions &amp; Variant Matrix</span>
            </h3>
            <p className="text-xs text-[#786F5E] mt-0.5 m-0">
              Enable Colours, Sizes, or Pack Sizes to automatically generate every combination while preserving existing prices and stock.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSyncMatrix}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F3E2E] text-white rounded-md text-xs font-bold uppercase tracking-wider hover:bg-[#16503c] transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw size={14} />
            <span>Generate / Sync Variants</span>
          </button>
        </div>

        {/* Axis Toggles */}
        <div className="flex flex-wrap gap-3">
          <label
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
              useColour
                ? 'bg-[#FAF7F0] border-[#B98725] text-[#16140F]'
                : 'bg-white border-[#E8DCC2] text-[#786F5E]'
            }`}
          >
            <input
              type="checkbox"
              checked={useColour}
              onChange={(e) => onToggleColour(e.target.checked)}
              className="accent-[#B98725]"
            />
            <Palette size={14} className="text-[#B98725]" />
            <span>Has Colours</span>
          </label>

          <label
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
              useSize
                ? 'bg-[#FAF7F0] border-[#B98725] text-[#16140F]'
                : 'bg-white border-[#E8DCC2] text-[#786F5E]'
            }`}
          >
            <input
              type="checkbox"
              checked={useSize}
              onChange={(e) => onToggleSize(e.target.checked)}
              className="accent-[#B98725]"
            />
            <Ruler size={14} className="text-[#B98725]" />
            <span>Has Sizes</span>
          </label>

          <label
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
              usePackSize
                ? 'bg-[#FAF7F0] border-[#B98725] text-[#16140F]'
                : 'bg-white border-[#E8DCC2] text-[#786F5E]'
            }`}
          >
            <input
              type="checkbox"
              checked={usePackSize}
              onChange={(e) => onTogglePackSize(e.target.checked)}
              className="accent-[#B98725]"
            />
            <Package size={14} className="text-[#B98725]" />
            <span>Has Pack Size / Volume / Weight</span>
          </label>
        </div>

        {/* Colours Builder */}
        {useColour && (
          <div className="p-4 rounded-lg bg-[#FCFAF5] border border-[#E8DCC2] space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#16140F] block">
              Colours (for Swatches &amp; Colour-Wise Photos)
            </span>

            <div className="flex flex-wrap gap-2">
              {colours.map((col) => (
                <div
                  key={col.name}
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-white border border-[#E8DCC2] text-xs font-semibold text-[#16140F]"
                >
                  <input
                    type="color"
                    value={col.hex}
                    onChange={(e) => {
                      const hex = e.target.value;
                      onChangeColours((prev) =>
                        prev.map((c) => (c.name === col.name ? { ...c, hex } : c))
                      );
                      onChangeVariants((prev) =>
                        prev.map((v) =>
                          v.option_values?.['Colour'] === col.name
                            ? { ...v, option_values: { ...v.option_values, ColourHex: hex } }
                            : v
                        )
                      );
                    }}
                    className="w-5 h-5 rounded cursor-pointer border-0 p-0 bg-transparent"
                    title="Pick swatch hex colour"
                  />
                  <span>{col.name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveColour(col.name)}
                    className="text-stone-400 hover:text-rose-600 cursor-pointer ml-0.5"
                    title="Remove colour"
                  >
                    &times;
                  </button>
                </div>
              ))}
              {colours.length === 0 && (
                <span className="text-xs text-[#786F5E] italic">No colours added yet.</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="color"
                value={newColorHex}
                onChange={(e) => setNewColorHex(e.target.value)}
                className="w-9 h-9 rounded border border-[#E8DCC2] p-0.5 bg-white cursor-pointer"
                title="Choose swatch hex"
              />
              <input
                type="text"
                value={newColorName}
                onChange={(e) => {
                  setNewColorName(e.target.value);
                  setNewColorHex(suggestColorHex(e.target.value));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddColour();
                  }
                }}
                placeholder="e.g. Emerald Green, Maroon, Ivory..."
                className="px-3 py-1.5 border border-[#E8DCC2] rounded-md text-xs bg-white text-[#16140F] min-w-[210px]"
              />
              <button
                type="button"
                onClick={handleAddColour}
                className="px-3 py-1.5 bg-[#B98725] hover:bg-[#a6771d] text-white rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                + Add Colour
              </button>
            </div>
          </div>
        )}

        {/* Sizes Builder */}
        {useSize && (
          <div className="p-4 rounded-lg bg-[#FCFAF5] border border-[#E8DCC2] space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#16140F] block">
              Sizes
            </span>

            <div className="flex flex-wrap gap-1.5">
              {[...PRESET_APPAREL_SIZES, ...PRESET_BANGLE_SIZES].map((sz) => {
                const selected = sizes.includes(sz);
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => toggleSizeChip(sz)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#0F3E2E] text-white border-[#0F3E2E]'
                        : 'bg-white text-[#554E41] border-[#E8DCC2] hover:border-[#B98725]'
                    }`}
                  >
                    {sz}
                  </button>
                );
              })}
              {sizes
                .filter((s) => ![...PRESET_APPAREL_SIZES, ...PRESET_BANGLE_SIZES].includes(s))
                .map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => toggleSizeChip(sz)}
                    className="px-2.5 py-1 rounded text-xs font-semibold border bg-[#0F3E2E] text-white border-[#0F3E2E] cursor-pointer"
                  >
                    {sz} &times;
                  </button>
                ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={customSize}
                onChange={(e) => setCustomSize(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomSize();
                  }
                }}
                placeholder="Custom size (e.g. 38, Unstitched)"
                className="px-3 py-1.5 border border-[#E8DCC2] rounded-md text-xs bg-white text-[#16140F]"
              />
              <button
                type="button"
                onClick={handleAddCustomSize}
                className="px-3 py-1.5 bg-[#B98725] hover:bg-[#a6771d] text-white rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                + Add Size
              </button>
            </div>
          </div>
        )}

        {/* Pack Size Builder */}
        {usePackSize && (
          <div className="p-4 rounded-lg bg-[#FCFAF5] border border-[#E8DCC2] space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#16140F] block">
              Pack Sizes / Volumes / Weights
            </span>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_PACK_SIZES.map((pk) => {
                const selected = packSizes.includes(pk);
                return (
                  <button
                    key={pk}
                    type="button"
                    onClick={() => togglePackChip(pk)}
                    className={`px-2.5 py-1 rounded text-xs font-semibold border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#0F3E2E] text-white border-[#0F3E2E]'
                        : 'bg-white text-[#554E41] border-[#E8DCC2] hover:border-[#B98725]'
                    }`}
                  >
                    {pk}
                  </button>
                );
              })}
              {packSizes
                .filter((p) => !PRESET_PACK_SIZES.includes(p))
                .map((pk) => (
                  <button
                    key={pk}
                    type="button"
                    onClick={() => togglePackChip(pk)}
                    className="px-2.5 py-1 rounded text-xs font-semibold border bg-[#0F3E2E] text-white border-[#0F3E2E] cursor-pointer"
                  >
                    {pk} &times;
                  </button>
                ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={customPack}
                onChange={(e) => setCustomPack(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomPack();
                  }
                }}
                placeholder="Custom pack (e.g. 750 ml, 2 kg)"
                className="px-3 py-1.5 border border-[#E8DCC2] rounded-md text-xs bg-white text-[#16140F]"
              />
              <button
                type="button"
                onClick={handleAddCustomPack}
                className="px-3 py-1.5 bg-[#B98725] hover:bg-[#a6771d] text-white rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                + Add Pack
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Variant Inventory & Bulk Pricing */}
      <div className="bg-white p-6 rounded-xl border border-[#E8DCC2] shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8DCC2]">
          <div>
            <h3 className="font-serif font-bold text-base text-[#16140F] m-0">
              2. Variants, Pricing &amp; Inventory ({variants.length})
            </h3>
            <p className="text-xs text-[#786F5E] mt-0.5 m-0">
              Each SKU has its own selling price, MRP, and stock. Use Bulk Apply for fast pricing.
            </p>
          </div>
          <button
            type="button"
            onClick={addManualVariant}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FAF7F0] border border-[#E8DCC2] text-[#16140F] rounded text-xs font-bold uppercase tracking-wider hover:bg-[#F0E8D5] transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Add Single Variant</span>
          </button>
        </div>

        {/* Parent Product SKU Prefix */}
        <div className="p-3.5 rounded-lg bg-[#FCFAF5] border border-[#E8DCC2] flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#786F5E] mb-1">
                Parent Product SKU Prefix
              </label>
              <input
                type="text"
                value={skuPrefix}
                onChange={(e) => setSkuPrefix(e.target.value.toUpperCase())}
                placeholder="e.g. BZ-VELVET"
                className="w-48 px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs font-mono bg-white text-[#16140F]"
              />
            </div>
            <button
              type="button"
              onClick={handleApplySkuPrefix}
              className="px-3 py-1.5 bg-[#0F3E2E] hover:bg-[#16503c] text-white rounded text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Generate Variant SKUs
            </button>
          </div>
          <p className="text-[11px] text-[#786F5E] m-0">
            Each variant needs its own unique SKU (e.g. <code>{skuPrefix || 'BZ-PROD'}-M-MAROON</code>). Short &amp; full descriptions are shared across all variants.
          </p>
        </div>

        {/* Bulk Apply Toolbar */}
        {variants.length > 1 && (
          <div className="p-3.5 rounded-lg bg-[#FAF7F0] border border-[#E8DCC2] flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#786F5E] mb-1">
                Bulk Target
              </label>
              <select
                value={bulkScope}
                onChange={(e) => setBulkScope(e.target.value)}
                className="px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs bg-white text-[#16140F]"
              >
                <option value="ALL">All Variants ({variants.length})</option>
                {bulkScopeValues.map((val) => (
                  <option key={val} value={val}>
                    Only: {val}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#786F5E] mb-1">
                Set Price (₹)
              </label>
              <input
                type="number"
                min={1}
                placeholder="Leave blank"
                value={bulkPrice}
                onChange={(e) => setBulkPrice(e.target.value)}
                className="w-28 px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#786F5E] mb-1">
                Set MRP (₹)
              </label>
              <input
                type="number"
                min={0}
                placeholder="Leave blank"
                value={bulkMrp}
                onChange={(e) => setBulkMrp(e.target.value)}
                className="w-28 px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#786F5E] mb-1">
                Set Stock
              </label>
              <input
                type="number"
                min={0}
                placeholder="Leave blank"
                value={bulkStock}
                onChange={(e) => setBulkStock(e.target.value)}
                className="w-24 px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs bg-white"
              />
            </div>
            <button
              type="button"
              onClick={handleBulkApply}
              className="px-3.5 py-1.5 bg-[#B98725] hover:bg-[#a6771d] text-white rounded text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Apply to Rows
            </button>
          </div>
        )}

        {/* Variant Cards */}
        <div className="space-y-3">
          {variants.map((variant, idx) => {
            const ov = variant.option_values || {};
            return (
              <div
                key={variant.id}
                className="p-4 border border-[#E8DCC2] rounded-lg bg-[#FCFAF5] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center flex-wrap gap-2">
                    <span className="text-xs font-bold text-[#B98725] uppercase tracking-wider">
                      Variant #{idx + 1}
                    </span>
                    {ov['Colour'] && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white border border-[#E8DCC2] text-[11px] font-semibold">
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ backgroundColor: ov['ColourHex'] || suggestColorHex(ov['Colour']) }}
                        />
                        {ov['Colour']}
                      </span>
                    )}
                    {ov['Size'] && (
                      <span className="px-2 py-0.5 rounded bg-white border border-[#E8DCC2] text-[11px] font-semibold">
                        Size: {ov['Size']}
                      </span>
                    )}
                    {ov['Pack size'] && (
                      <span className="px-2 py-0.5 rounded bg-white border border-[#E8DCC2] text-[11px] font-semibold">
                        Pack: {ov['Pack size']}
                      </span>
                    )}
                  </div>

                  {variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeVariant(idx)}
                      className="text-rose-600 hover:text-rose-800 p-1 rounded cursor-pointer"
                      title="Remove variant"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#554E41] uppercase tracking-wider mb-1">
                      Label / Option *
                    </label>
                    <input
                      type="text"
                      required
                      value={variant.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeVariants((prev) =>
                          prev.map((v, i) => (i === idx ? { ...v, label: val } : v))
                        );
                      }}
                      className="w-full px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs bg-white text-[#16140F]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#554E41] uppercase tracking-wider mb-1">
                      SKU Code *
                    </label>
                    <input
                      type="text"
                      required
                      value={variant.sku}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeVariants((prev) =>
                          prev.map((v, i) => (i === idx ? { ...v, sku: val } : v))
                        );
                      }}
                      className="w-full px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs bg-white font-mono text-[#16140F]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#554E41] uppercase tracking-wider mb-1">
                      Selling Price (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={variant.priceRupees}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeVariants((prev) =>
                          prev.map((v, i) => (i === idx ? { ...v, priceRupees: Number(val) } : v))
                        );
                      }}
                      className="w-full px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs bg-white font-semibold text-[#16140F]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#554E41] uppercase tracking-wider mb-1">
                      Compare Price / MRP (₹)
                    </label>
                    <input
                      type="number"
                      value={variant.comparePriceRupees}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeVariants((prev) =>
                          prev.map((v, i) =>
                            i === idx ? { ...v, comparePriceRupees: val ? Number(val) : '' } : v
                          )
                        );
                      }}
                      className="w-full px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs bg-white text-[#786F5E]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-[#E8DCC2]/50">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#554E41] uppercase tracking-wider mb-1">
                      Inventory Stock *
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={variant.stock}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeVariants((prev) =>
                          prev.map((v, i) => (i === idx ? { ...v, stock: Number(val) } : v))
                        );
                      }}
                      className="w-full px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs bg-white font-bold text-emerald-800"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#554E41] uppercase tracking-wider mb-1">
                      Net Quantity (Unit Price)
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="any"
                      value={variant.netQuantity}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeVariants((prev) =>
                          prev.map((v, i) =>
                            i === idx
                              ? { ...v, netQuantity: val !== '' && Number(val) > 0 ? Number(val) : '' }
                              : v
                          )
                        );
                      }}
                      placeholder="e.g. 500"
                      className="w-full px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs bg-white text-[#16140F]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#554E41] uppercase tracking-wider mb-1">
                      Unit
                    </label>
                    <select
                      value={variant.netUnit}
                      onChange={(e) => {
                        const val = e.target.value as 'g' | 'ml' | 'piece';
                        onChangeVariants((prev) =>
                          prev.map((v, i) => (i === idx ? { ...v, netUnit: val } : v))
                        );
                      }}
                      className="w-full px-2.5 py-1.5 border border-[#E8DCC2] rounded text-xs bg-white text-[#16140F]"
                    >
                      <option value="piece">piece</option>
                      <option value="ml">ml</option>
                      <option value="g">g</option>
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
