import Link from 'next/link';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { query } from '@/lib/journal/api';
import { journal } from '@/lib/journal/server';
import { Cards, Feature } from './cards';
import { Pager, Unavailable } from './feedback';

export type Params = Record<string, string | string[] | undefined>;
const clean = (v: Params[string]) =>
  typeof v === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v) && v.length <= 120 ? v : undefined;

export default async function Listing({ params }: { params: Params }) {
  const page = Math.max(1, Math.min(100000, Math.floor(Number(params.page) || 1)));
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 100) || undefined : undefined;
  const category = clean(params.category);
  const tag = clean(params.tag);
  const kind = params.kind === 'news' || params.kind === 'blog' ? params.kind : undefined;
  const filter = { kind, category, tag, q };
  const href = (change: Record<string, string | number>) => '/journal' + query({ ...filter, ...change });
  const filtered = !!(q || category || tag || kind);
  const limit = 9;
  const [posts, topics] = await Promise.all([
    journal('list', { ...filter, page, limit }).catch(() => null),
    journal('topics').catch(() => null),
  ]);
  const lead = !filtered && page === 1 ? posts?.items[0] : null;
  const items = (lead ? posts?.items.slice(1) : posts?.items) || [];
  const tagName = topics?.tags.find((t) => t.slug === tag)?.name || tag;
  return (
    <div className="shell listing">
      <div className="title-row">
        <div>
          <span className="kicker">Stories from Barakah Bazaar</span>
          <h1>
            The Barakah <i>Journal</i>
          </h1>
        </div>
        <form className="searchbar" role="search" method="get" action="/journal" key={q}>
          <input
            aria-label="Search articles"
            type="search"
            name="q"
            placeholder="Search the journal"
            maxLength={100}
            defaultValue={q}
          />
          <button type="submit" aria-label="Submit journal search">
            <Search size={18} />
          </button>
          {Object.entries({ kind, category, tag }).map(
            ([key, value]) => value && <input key={key} type="hidden" name={key} value={value} />,
          )}
        </form>
      </div>
      <nav className="journal-tabs" aria-label="Journal sections">
        {[
          ['', 'All stories'],
          ['blog', 'Blog'],
          ['news', 'Industry news'],
        ].map(([value, label]) => (
          <Link
            href={href({ kind: value })}
            key={value}
            aria-current={(kind || '') === value ? 'page' : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {lead && <Feature story={lead} />}
      {!posts ? (
        <Unavailable />
      ) : (
        <section className="stories-section" id="stories">
          <div className="stories-top">
            {(items.length > 0 || filtered || page > 1) && (
              <h2>
                {q
                  ? 'Search results'
                  : kind === 'blog'
                    ? 'Blog'
                    : kind === 'news'
                      ? 'Industry news'
                      : filtered
                        ? 'Articles'
                        : 'Latest stories'}
              </h2>
            )}
            {!!topics?.categories.length && (
              <nav className="filters" aria-label="Journal categories">
                <Link href={href({ category: '' })} aria-current={!category ? 'page' : undefined}>
                  All topics
                </Link>
                {topics.categories.map((c) => (
                  <Link
                    key={c.id}
                    href={href({ category: c.slug })}
                    aria-current={category === c.slug ? 'page' : undefined}
                  >
                    {c.name}
                  </Link>
                ))}
              </nav>
            )}
          </div>
          {(q || tag || category) && (
            <div className="active-filters">
              <span>
                {posts.total} {posts.total === 1 ? 'article' : 'articles'}
                {q && ' for “' + q + '”'}
                {tag && ' tagged #' + tagName}
              </span>
              <Link className="text-link" href="/journal">
                Clear filters <X size={14} />
              </Link>
            </div>
          )}
          {items.length ? (
            <Cards stories={items} />
          ) : (
            !lead && (
              <div className="empty">
                {filtered || page > 1 ? (
                  <>
                    <h3>No matching articles</h3>
                    <Link className="text-link" href="/journal">
                      Browse all stories
                    </Link>
                  </>
                ) : (
                  <>
                    <h3>Our first stories are on the way</h3>
                    <p>
                      Explore our bridal collections, natural ingredients and Kerala coconut oil while you
                      wait.
                    </p>
                    <Link href="/#collections" className="text-link">
                      Explore collections <ArrowUpRight size={16} />
                    </Link>
                  </>
                )}
              </div>
            )
          )}
          <Pager page={page} total={posts.total} limit={limit} href={(p) => href({ page: p }) + '#stories'} />
        </section>
      )}
    </div>
  );
}
