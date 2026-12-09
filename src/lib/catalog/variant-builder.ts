import { CatalogImage, CatalogVariant } from './types';

export interface ColorOptionItem {
  name: string;
  hex: string;
}

export interface EditableVariant {
  id: string;
  label: string;
  sku: string;
  priceRupees: number;
  comparePriceRupees: number | string;
  stock: number;
  netQuantity: number | string;
  netUnit: 'g' | 'ml' | 'piece';
  option_values: Record<string, string>;
  is_active?: boolean;
}

export const COLOR_HEX_PRESETS: Record<string, string> = {
  'Bridal Red': '#8B1E2B',
  'Deep Crimson': '#66111B',
  'Maroon': '#54151C',
  'Plum': '#4A1525',
  'Blush Pink': '#E3B9BC',
  'Soft Peach': '#E8C4B8',
  'Rose Pink': '#C76D82',
  'Mustard Yellow': '#C28B1E',
  'Mint Green': '#A3BFA8',
  'Emerald Green': '#1F5B3A',
  'Olive Sage': '#6C7A58',
  'Midnight Navy': '#18243B',
  'Aqua Blue': '#5BA4B5',
  'Gold': '#C5A049',
  'Ivory': '#F5EFE0',
  'Black': '#1C1B18',
};

export const PRESET_APPAREL_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];
export const PRESET_BANGLE_SIZES = ['2.4 (Small)', '2.6 (Medium)', '2.8 (Large)'];
export const PRESET_PACK_SIZES = ['100 g', '250 g', '500 g', '1 kg', '200 ml', '300 ml', '500 ml', '1 L'];

export function suggestColorHex(name: string): string {
  const clean = name.trim().toLowerCase();
  for (const [k, hex] of Object.entries(COLOR_HEX_PRESETS)) {
    if (k.toLowerCase() === clean || clean.includes(k.toLowerCase())) {
      return hex;
    }
  }
  return '#8A641A';
}

export function slugifySkuPart(text: string, maxLen = 18): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
}

export function parsePackQuantityAndUnit(packSize: string): {
  netQuantity: number | '';
  netUnit: 'g' | 'ml' | 'piece';
} {
  const m = String(packSize || '').trim().match(/^(\d+(?:\.\d+)?)\s*(g|gm|kg|ml|l|ltr|piece|pcs?)$/i);
  if (!m) return { netQuantity: '', netUnit: 'piece' };
  const num = Number(m[1]);
  const unitRaw = m[2].toLowerCase();
  if (unitRaw === 'kg') return { netQuantity: Math.round(num * 1000), netUnit: 'g' };
  if (unitRaw === 'g' || unitRaw === 'gm') return { netQuantity: num, netUnit: 'g' };
  if (unitRaw === 'l' || unitRaw === 'ltr') return { netQuantity: Math.round(num * 1000), netUnit: 'ml' };
  if (unitRaw === 'ml') return { netQuantity: num, netUnit: 'ml' };
  return { netQuantity: num, netUnit: 'piece' };
}

export function inferOptionDimensions(variants: EditableVariant[]) {
  const colourMap = new Map<string, string>();
  const sizeSet = new Set<string>();
  const packSet = new Set<string>();

  for (const v of variants) {
    const ov = v.option_values || {};
    const c = ov['Colour']?.trim();
    if (c && !colourMap.has(c)) {
      colourMap.set(c, ov['ColourHex'] || suggestColorHex(c));
    }
    const s = ov['Size']?.trim();
    if (s) sizeSet.add(s);
    const p = ov['Pack size']?.trim();
    if (p) packSet.add(p);
  }

  const colours: ColorOptionItem[] = Array.from(colourMap.entries()).map(([name, hex]) => ({
    name,
    hex,
  }));
  const sizes = Array.from(sizeSet);
  const packSizes = Array.from(packSet);

  return {
    useColour: colours.length > 0,
    useSize: sizes.length > 0,
    usePackSize: packSizes.length > 0,
    colours,
    sizes,
    packSizes,
  };
}

export function buildOptionNames(flags: {
  useColour: boolean;
  useSize: boolean;
  usePackSize: boolean;
}): string[] {
  const names: string[] = [];
  if (flags.useSize) names.push('Size');
  if (flags.useColour) names.push('Colour');
  if (flags.usePackSize) names.push('Pack size');
  return names;
}

export function generateVariantMatrix(params: {
  productSlug: string;
  colours: ColorOptionItem[];
  sizes: string[];
  packSizes: string[];
  existingVariants: EditableVariant[];
  defaultPriceRupees: number;
  defaultComparePriceRupees: number | '';
  defaultStock: number;
}): EditableVariant[] {
  const {
    productSlug,
    colours,
    sizes,
    packSizes,
    existingVariants,
    defaultPriceRupees,
    defaultComparePriceRupees,
    defaultStock,
  } = params;

  const activeColours = colours.length > 0 ? colours : [null];
  const activeSizes = sizes.length > 0 ? sizes : [null];
  const activePacks = packSizes.length > 0 ? packSizes : [null];

  const prefix = slugifySkuPart(productSlug || 'PROD') || 'PROD';
  const result: EditableVariant[] = [];
  const usedSkus = new Set<string>();

  for (const col of activeColours) {
    for (const sz of activeSizes) {
      for (const pk of activePacks) {
        if (!col && !sz && !pk) continue;

        const optionValues: Record<string, string> = {};
        const labelParts: string[] = [];
        const skuParts: string[] = [prefix];

        if (sz) {
          optionValues['Size'] = sz;
          labelParts.push(sz);
          skuParts.push(slugifySkuPart(sz));
        }
        if (pk) {
          optionValues['Pack size'] = pk;
          labelParts.push(pk);
          skuParts.push(slugifySkuPart(pk));
        }
        if (col) {
          optionValues['Colour'] = col.name;
          optionValues['ColourHex'] = col.hex;
          labelParts.push(col.name);
          skuParts.push(slugifySkuPart(col.name));
        }

        const label = labelParts.join(' / ');
        const match = existingVariants.find((v) => {
          const ov = v.option_values || {};
          const mCol = !col || ov['Colour'] === col.name;
          const mSz = !sz || ov['Size'] === sz;
          const mPk = !pk || ov['Pack size'] === pk;
          return mCol && mSz && mPk && Boolean(ov['Colour']) === Boolean(col) && Boolean(ov['Size']) === Boolean(sz) && Boolean(ov['Pack size']) === Boolean(pk);
        });

        let candidateSku = match?.sku || skuParts.filter(Boolean).join('-');
        let suffix = 2;
        while (usedSkus.has(candidateSku)) {
          candidateSku = `${skuParts.filter(Boolean).join('-')}-${suffix++}`;
        }
        usedSkus.add(candidateSku);

        const parsedPack = pk ? parsePackQuantityAndUnit(pk) : { netQuantity: '' as const, netUnit: 'piece' as const };

        result.push({
          id: match?.id || `var_${Date.now()}_${result.length + 1}`,
          label,
          sku: candidateSku,
          priceRupees: match?.priceRupees ?? defaultPriceRupees,
          comparePriceRupees: match?.comparePriceRupees ?? defaultComparePriceRupees,
          stock: match?.stock ?? defaultStock,
          netQuantity: match?.netQuantity !== undefined && match?.netQuantity !== '' ? match.netQuantity : parsedPack.netQuantity,
          netUnit: match?.netUnit || parsedPack.netUnit,
          option_values: optionValues,
          is_active: match?.is_active ?? true,
        });
      }
    }
  }

  return result;
}

/**
 * Resolves ordered gallery images for a customer's active Colour / Variant selection.
 * Prioritizes variant-specific or colour-specific photos first, followed by shared photos.
 */
export function getGalleryImagesForSelection(
  images: CatalogImage[],
  selectedColour?: string | null,
  selectedVariantId?: string | null
): CatalogImage[] {
  if (!Array.isArray(images) || images.length === 0) return [];

  const variantSpecific = selectedVariantId
    ? images.filter((img) => img.variant_id === selectedVariantId)
    : [];

  const colourSpecific = selectedColour
    ? images.filter(
        (img) =>
          img.color &&
          img.color.toLowerCase() === selectedColour.toLowerCase() &&
          img.variant_id !== selectedVariantId
      )
    : [];

  const shared = images.filter((img) => !img.color && !img.variant_id);

  const combined = [...variantSpecific, ...colourSpecific, ...shared];
  if (combined.length > 0) {
    // Deduplicate preserving priority order
    const seen = new Set<string>();
    return combined.filter((img) => {
      const key = img.id || String(img.storage_path);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  return images;
}
