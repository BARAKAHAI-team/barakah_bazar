import { describe, it, expect } from 'vitest';
import {
  DEFAULT_COLLECTIONS_DISPLAY,
  buildCollectionsSubtitle,
  normalizeCollectionsDisplay,
  resolveCategoryCardFrame,
} from './collections-display-shared';

describe('collections-display', () => {
  it('defaults to uncropped 4/5 contain framing so mixed-ratio category images are not trimmed', () => {
    const frame = resolveCategoryCardFrame('bridal', DEFAULT_COLLECTIONS_DISPLAY);
    expect(frame.aspectRatio).toBe('4/5');
    expect(frame.aspectClass).toBe('aspect-[4/5]');
    expect(frame.imageFit).toBe('contain');
    expect(frame.fitClass).toBe('object-contain');
    expect(frame.isAutoAspect).toBe(false);
  });

  it('respects per-slug cover framing and focal alignment overrides', () => {
    const normalized = normalizeCollectionsDisplay({
      cardAspectRatio: '4/3',
      defaultImageFit: 'contain',
      bySlug: {
        bridal: { imageFit: 'cover', imagePosition: 'top' },
        naturals: { imageFit: 'cover', imagePosition: 'center' },
      },
    });

    const bridalFrame = resolveCategoryCardFrame('bridal', normalized);
    expect(bridalFrame.aspectClass).toBe('aspect-[4/3]');
    expect(bridalFrame.imageFit).toBe('cover');
    expect(bridalFrame.fitClass).toBe('object-cover');
    expect(bridalFrame.positionClass).toBe('object-top');

    const oilFrame = resolveCategoryCardFrame('coconut-oil', normalized);
    expect(oilFrame.imageFit).toBe('contain');
    expect(oilFrame.fitClass).toBe('object-contain');
  });

  it('handles auto natural aspect mode and dynamic collection subtitle counts', () => {
    const autoSettings = normalizeCollectionsDisplay({ cardAspectRatio: 'auto' });
    const frame = resolveCategoryCardFrame('attars', autoSettings);
    expect(frame.isAutoAspect).toBe(true);
    expect(frame.aspectClass).toBe('');

    expect(buildCollectionsSubtitle(1)).toContain('A signature pillar');
    expect(buildCollectionsSubtitle(3)).toContain('Three distinct pillars');
    expect(buildCollectionsSubtitle(5)).toContain('5 distinct pillars');
    expect(buildCollectionsSubtitle(5, 'Custom collections blurb')).toBe('Custom collections blurb');
  });
});
