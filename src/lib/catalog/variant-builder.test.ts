import { describe, it, expect } from 'vitest';
import {
  buildOptionNames,
  generateVariantMatrix,
  getGalleryImagesForSelection,
  inferOptionDimensions,
  parsePackQuantityAndUnit,
} from './variant-builder';
import { CatalogImage } from './types';

describe('variant-builder', () => {
  it('generates Colour x Size cartesian matrix and preserves existing variant pricing/stock', () => {
    const existing = [
      {
        id: 'existing-m-maroon',
        label: 'M / Maroon',
        sku: 'CUSTOM-SKU-M',
        priceRupees: 4500,
        comparePriceRupees: 5500,
        stock: 7,
        netQuantity: '' as const,
        netUnit: 'piece' as const,
        option_values: { Colour: 'Maroon', ColourHex: '#54151C', Size: 'M' },
      },
    ];

    const generated = generateVariantMatrix({
      productSlug: 'velvet-anarkali',
      colours: [
        { name: 'Maroon', hex: '#54151C' },
        { name: 'Plum', hex: '#4A1525' },
      ],
      sizes: ['S', 'M'],
      packSizes: [],
      existingVariants: existing,
      defaultPriceRupees: 4200,
      defaultComparePriceRupees: 5000,
      defaultStock: 10,
    });

    expect(generated).toHaveLength(4);
    const preserved = generated.find((v) => v.id === 'existing-m-maroon');
    expect(preserved?.sku).toBe('CUSTOM-SKU-M');
    expect(preserved?.priceRupees).toBe(4500);
    expect(preserved?.stock).toBe(7);

    const newVariant = generated.find(
      (v) => v.option_values.Colour === 'Plum' && v.option_values.Size === 'S'
    );
    expect(newVariant?.priceRupees).toBe(4200);
    expect(newVariant?.label).toBe('S / Plum');
  });

  it('infers active option axes and parses pack sizes cleanly', () => {
    expect(parsePackQuantityAndUnit('1 L')).toEqual({ netQuantity: 1000, netUnit: 'ml' });
    expect(parsePackQuantityAndUnit('250 g')).toEqual({ netQuantity: 250, netUnit: 'g' });

    const inferred = inferOptionDimensions([
      {
        id: '1',
        label: '500 ml',
        sku: 'OIL-500',
        priceRupees: 350,
        comparePriceRupees: '',
        stock: 15,
        netQuantity: 500,
        netUnit: 'ml',
        option_values: { 'Pack size': '500 ml' },
      },
    ]);

    expect(inferred.usePackSize).toBe(true);
    expect(inferred.useColour).toBe(false);
    expect(inferred.packSizes).toEqual(['500 ml']);
    expect(buildOptionNames({ useColour: true, useSize: true, usePackSize: false })).toEqual([
      'Size',
      'Colour',
    ]);
  });

  it('prioritizes colour-specific and variant-specific gallery images over shared images', () => {
    const imgs: CatalogImage[] = [
      { id: 'shared-1', storage_path: '/shared.jpg', alt: 'Shared', sort_order: 0, is_primary: true, color: null, variant_id: null },
      { id: 'maroon-1', storage_path: '/maroon.jpg', alt: 'Maroon', sort_order: 1, is_primary: false, color: 'Maroon', variant_id: null },
      { id: 'plum-1', storage_path: '/plum.jpg', alt: 'Plum', sort_order: 2, is_primary: false, color: 'Plum', variant_id: null },
    ];

    const maroonGallery = getGalleryImagesForSelection(imgs, 'Maroon', 'v-maroon-m');
    expect(maroonGallery.map((i) => i.id)).toEqual(['maroon-1', 'shared-1']);

    const plumGallery = getGalleryImagesForSelection(imgs, 'Plum', 'v-plum-s');
    expect(plumGallery.map((i) => i.id)).toEqual(['plum-1', 'shared-1']);
  });
});
