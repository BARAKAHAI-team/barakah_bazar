export type CardAspectRatio = '4/5' | '1/1' | '4/3' | 'auto';
export type CategoryImageFit = 'contain' | 'cover';
export type CategoryImagePosition = 'top' | 'center' | 'bottom';

export interface CategoryFramingPref {
  imageFit: CategoryImageFit;
  imagePosition: CategoryImagePosition;
}

export interface CollectionsDisplaySettings {
  eyebrow: string;
  title: string;
  subtitle: string;
  cardAspectRatio: CardAspectRatio;
  defaultImageFit: CategoryImageFit;
  defaultImagePosition: CategoryImagePosition;
  bySlug: Record<string, CategoryFramingPref>;
  updatedAt?: string;
}

export const COLLECTIONS_DISPLAY_SETTING_KEY = 'collections_display';

export const DEFAULT_COLLECTIONS_DISPLAY: CollectionsDisplaySettings = {
  eyebrow: 'OUR SIGNATURE WORLDS',
  title: 'Curated Collections',
  subtitle: '',
  cardAspectRatio: '4/5',
  defaultImageFit: 'contain',
  defaultImagePosition: 'top',
  bySlug: {},
};

const VALID_ASPECTS = new Set<CardAspectRatio>(['4/5', '1/1', '4/3', 'auto']);
const VALID_FITS = new Set<CategoryImageFit>(['contain', 'cover']);
const VALID_POSITIONS = new Set<CategoryImagePosition>(['top', 'center', 'bottom']);

export function normalizeCollectionsDisplay(raw: unknown): CollectionsDisplaySettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<CollectionsDisplaySettings>;

  const cardAspectRatio: CardAspectRatio = VALID_ASPECTS.has(input.cardAspectRatio as CardAspectRatio)
    ? (input.cardAspectRatio as CardAspectRatio)
    : DEFAULT_COLLECTIONS_DISPLAY.cardAspectRatio;

  const defaultImageFit: CategoryImageFit = VALID_FITS.has(input.defaultImageFit as CategoryImageFit)
    ? (input.defaultImageFit as CategoryImageFit)
    : DEFAULT_COLLECTIONS_DISPLAY.defaultImageFit;

  const defaultImagePosition: CategoryImagePosition = VALID_POSITIONS.has(
    input.defaultImagePosition as CategoryImagePosition
  )
    ? (input.defaultImagePosition as CategoryImagePosition)
    : DEFAULT_COLLECTIONS_DISPLAY.defaultImagePosition;

  const normalizedBySlug: Record<string, CategoryFramingPref> = {};
  if (input.bySlug && typeof input.bySlug === 'object') {
    for (const [slug, pref] of Object.entries(input.bySlug)) {
      if (!slug || !pref || typeof pref !== 'object') continue;
      normalizedBySlug[slug] = {
        imageFit: VALID_FITS.has(pref.imageFit) ? pref.imageFit : defaultImageFit,
        imagePosition: VALID_POSITIONS.has(pref.imagePosition)
          ? pref.imagePosition
          : defaultImagePosition,
      };
    }
  }

  return {
    eyebrow:
      typeof input.eyebrow === 'string' && input.eyebrow.trim()
        ? input.eyebrow.trim()
        : DEFAULT_COLLECTIONS_DISPLAY.eyebrow,
    title:
      typeof input.title === 'string' && input.title.trim()
        ? input.title.trim()
        : DEFAULT_COLLECTIONS_DISPLAY.title,
    subtitle: typeof input.subtitle === 'string' ? input.subtitle.trim() : '',
    cardAspectRatio,
    defaultImageFit,
    defaultImagePosition,
    bySlug: normalizedBySlug,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : undefined,
  };
}

export interface ResolvedCategoryCardFrame {
  aspectRatio: CardAspectRatio;
  aspectClass: string;
  isAutoAspect: boolean;
  imageFit: CategoryImageFit;
  imagePosition: CategoryImagePosition;
  fitClass: string;
  positionClass: string;
}

const ASPECT_CLASS_MAP: Record<CardAspectRatio, string> = {
  '4/5': 'aspect-[4/5]',
  '1/1': 'aspect-square',
  '4/3': 'aspect-[4/3]',
  auto: '',
};

const POSITION_CLASS_MAP: Record<CategoryImagePosition, string> = {
  top: 'object-top',
  center: 'object-center',
  bottom: 'object-bottom',
};

/**
 * Computes consistent Tailwind aspect/object classes for homepage category cards
 * and admin live previews so no image is unexpectedly trimmed.
 */
export function resolveCategoryCardFrame(
  slug: string,
  settings: CollectionsDisplaySettings
): ResolvedCategoryCardFrame {
  const pref = settings.bySlug?.[slug];
  const aspectRatio = settings.cardAspectRatio || '4/5';
  const imageFit = pref?.imageFit || settings.defaultImageFit || 'contain';
  const imagePosition = pref?.imagePosition || settings.defaultImagePosition || 'top';

  return {
    aspectRatio,
    aspectClass: ASPECT_CLASS_MAP[aspectRatio] ?? 'aspect-[4/5]',
    isAutoAspect: aspectRatio === 'auto',
    imageFit,
    imagePosition,
    fitClass: imageFit === 'cover' ? 'object-cover' : 'object-contain',
    positionClass: POSITION_CLASS_MAP[imagePosition] ?? 'object-center',
  };
}

export function buildCollectionsSubtitle(
  count: number,
  customSubtitle?: string | null
): string {
  if (customSubtitle && customSubtitle.trim()) {
    return customSubtitle.trim();
  }
  if (count === 1) {
    return 'A signature pillar of purity, timeless elegance, and artisanal living — crafted with authentic devotion and barakah.';
  }
  if (count === 3) {
    return 'Three distinct pillars of purity, timeless elegance, and artisanal living — crafted with authentic devotion and barakah.';
  }
  return `${count} distinct pillars of purity, timeless elegance, and artisanal living — crafted with authentic devotion and barakah.`;
}
