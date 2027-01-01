import Link from 'next/link';
import { journal } from '@/lib/journal/server';
import { dateText } from '@/lib/journal/format';
import { Pager } from './feedback';
import { Composer } from './composer';
import { Reauthenticate } from './reauth';

type Props = {
  slug: string;
  enabled: boolean;
  total: number;
  signedIn: boolean;
  stale: boolean;
  page: number;
};

export async function Comments({ slug, enabled, total, signedIn, stale, page }: Props) {
  const limit = 10;
  const feed = await journal('comments', { slug, page, limit }).catch(() => null);
  const path = '/journal/' + slug;
  return (
    <section id="comments" className="comments">
      <h2>
        Comments <span>({feed?.total ?? total})</span>
      </h2>
      {!enabled ? (
        <p className="muted">Comments are closed for this article.</p>
      ) : stale ? (
        <Reauthenticate />
      ) : signedIn ? (
        <Composer slug={slug} />
      ) : (
        <div className="join">
          <p>Have a question or a tip to share?</p>
          <Link className="j-button" href={'/login?next=' + encodeURIComponent(path + '#comments')}>
            Sign in to comment
          </Link>
        </div>
      )}
      {!feed ? (
        <p role="alert">Comments are temporarily unavailable.</p>
      ) : (
        <>
          {feed.items.map((comment) => (
            <div className="comment" key={comment.id}>
              <span className="initial" aria-hidden="true">
                {comment.name.slice(0, 1).toUpperCase()}
              </span>
              <div>
                <b>{comment.name}</b> <small>{dateText(comment.created_at)}</small>
                <p>{comment.message}</p>
              </div>
            </div>
          ))}
          <Pager
            total={feed.total}
            page={page}
            limit={limit}
            href={(n) => path + '?comments=' + n + '#comments'}
          />
        </>
      )}
    </section>
  );
}
