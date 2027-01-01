import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { journal } from '@/lib/journal/server';
import { JournalError } from '@/lib/journal/error';
import { identity } from '@/lib/journal/http';
import { cookies } from 'next/headers';
import { Unavailable } from '@/components/journal/feedback';
import ArticleView from '@/components/journal/article';
import { Comments } from '@/components/journal/comments';
import { Cards } from '@/components/journal/cards';
export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ comments?: string }> };

const getArticle = cache(async (slug: string) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) notFound();
  try {
    return await journal('post', { slug });
  } catch (e) {
    if (e instanceof JournalError && e.status === 404) notFound();
    return null;
  }
});
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const story = await getArticle((await params).slug);
  if (!story) return { title: 'Article unavailable', robots: { index: false } };
  const title = story.seo_title || story.title,
    description = story.seo_description || story.excerpt;
  const url = '/journal/' + story.slug;
  const images = story.cover_url ? [{ url: story.cover_url, alt: story.cover_alt }] : [];
  return {
    title,
    description,
    alternates: { canonical: url },
    keywords: story.tags.map((t) => t.name),
    openGraph: {
      title,
      description,
      type: 'article',
      url,
      images,
      authors: [story.author],
      publishedTime: story.publish_at ?? undefined,
      modifiedTime: story.updated_at,
    },
    twitter: { card: images.length ? 'summary_large_image' : 'summary', title, description, images },
  };
}
export default async function Reader({ params, searchParams }: Props) {
  const story = await getArticle((await params).slug);
  if (!story)
    return (
      <div className="shell">
        <Unavailable />
      </div>
    );
  const cookieStore = await cookies();
  const account = identity(cookieStore);
  return (
    <div className="shell reader">
      <Link className="back" href="/journal">
        <ArrowLeft size={16} /> Back to journal
      </Link>
      <ArticleView story={story} />
      <Comments
        page={Math.max(1, Math.min(100000, Math.floor(Number((await searchParams).comments) || 1)))}
        signedIn={!!account}
        stale={!account && cookieStore.has('bz_session')}
        enabled={story.comments_enabled}
        total={story.comment_count}
        slug={story.slug}
        key={story.slug}
      />
      {story.related.length > 0 && (
        <section className="related">
          <h2>Keep reading</h2>
          <Cards stories={story.related} />
        </section>
      )}
    </div>
  );
}
