import { revalidatePath } from 'next/cache';

interface RevalidateOptions {
  categorySlug?: string | null;
  productSlug?: string | null;
}

/**
 * Invalidates Next.js Data Cache & Full Route Cache for customer-facing
 * storefront pages and APIs immediately after an Admin Panel mutation.
 */
export function revalidateStorefront(options: RevalidateOptions = {}): void {
  const safeRevalidate = (path: string, type?: 'page' | 'layout') => {
    try {
      if (type) {
        revalidatePath(path, type);
      } else {
        revalidatePath(path);
      }
    } catch {
      // Ignore outside Next.js request context (e.g. unit tests)
    }
  };

  // Home page, about, search, and sitemap
  safeRevalidate('/', 'page');
  safeRevalidate('/about', 'page');
  safeRevalidate('/search', 'page');
  safeRevalidate('/sitemap.xml');

  // Dedicated & dynamic category/product routes
  safeRevalidate('/bridal', 'page');
  safeRevalidate('/naturals', 'page');
  safeRevalidate('/coconut-oil', 'page');
  safeRevalidate('/[category]', 'page');
  safeRevalidate('/[category]/[slug]', 'page');

  if (options.categorySlug) {
    safeRevalidate(`/${options.categorySlug}`, 'page');
    if (options.productSlug) {
      safeRevalidate(`/${options.categorySlug}/${options.productSlug}`, 'page');
    }
  }

  // Public JSON endpoints used by Header / Footer / banners
  safeRevalidate('/api/categories');
  safeRevalidate('/api/hero');
  safeRevalidate('/api/site-notices');
  safeRevalidate('/api/init');
  safeRevalidate('/api/search');
}
