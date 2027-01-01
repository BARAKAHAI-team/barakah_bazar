import { journal } from '@/lib/journal/server';
import { MetadataRoute } from 'next';
import { getAllCategories, listCategoryProducts } from '@/lib/catalog/data';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const [categories, stories] = await Promise.all([
    getAllCategories(true),
    journal('sitemap').catch(() => []),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    ...categories.map((cat) => ({
      url: `${siteUrl}/${cat.slug}`,
      lastModified: new Date(),
      changeFrequency: 'daily' as const,
      priority: 0.9,
    })),
    {
      url: `${siteUrl}/about`,
      lastModified: new Date('2026-10-12'),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${siteUrl}/contact`,
      lastModified: new Date('2026-10-12'),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${siteUrl}/policies/privacy`,
      lastModified: new Date('2026-10-12'),
      changeFrequency: 'yearly',
      priority: 0.1,
    },
    {
      url: `${siteUrl}/policies/terms`,
      lastModified: new Date('2026-10-12'),
      changeFrequency: 'yearly',
      priority: 0.1,
    },
    {
      url: `${siteUrl}/policies/returns`,
      lastModified: new Date('2026-10-12'),
      changeFrequency: 'yearly',
      priority: 0.1,
    },
    {
      url: `${siteUrl}/policies/shipping`,
      lastModified: new Date('2026-10-12'),
      changeFrequency: 'yearly',
      priority: 0.1,
    },
  ];

  const categoryProducts = await Promise.all(
    categories.map((cat) => listCategoryProducts({ categorySlug: cat.slug, limit: 100 }))
  );

  const productRoutes: MetadataRoute.Sitemap = categoryProducts.flatMap((res) =>
    res.products
      .filter((p) => p.is_active)
      .map((p) => ({
        url: `${siteUrl}/${p.category_slug}/${p.slug}`,
        lastModified: new Date(p.created_at || Date.now()),
        changeFrequency: 'weekly' as const,
        priority: 0.8,
      }))
  );

  const journalRoutes: MetadataRoute.Sitemap = [
    { url: siteUrl + '/journal', changeFrequency: 'daily', priority: 0.7 },
    ...stories.map((story) => ({
      url: siteUrl + '/journal/' + story.slug,
      lastModified: new Date(story.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    })),
  ];
  return [...staticRoutes, ...productRoutes, ...journalRoutes];
}
