import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Json } from '@/lib/supabase/database.types';
import { JournalError } from './error';
import type { List, Story, Topics, Article, CommentRow } from './types';

type Results = {
  admin: boolean;
  list: List<Story>;
  post: Article;
  topics: Topics;
  comments: List<CommentRow>;
  comment: { status: 'pending' };
  write: { id: string };
  sitemap: { slug: string; updated_at: string }[];
};
export const unavailable = 'Journal unavailable. Check the Supabase connection and journal migration.';

export async function journal<K extends keyof Results>(
  endpoint: K,
  payload: object = {},
): Promise<Results[K]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
    throw new JournalError(503, 'The journal database is not configured.');
  const { data, error } = await createAdminClient()
    .rpc(`journal_${endpoint}`, { payload: payload as Json })
    .abortSignal(AbortSignal.timeout(endpoint === 'write' ? 15000 : 6000));
  if (error) {
    switch (error.code) {
      case 'P0002':
        throw new JournalError(404, 'This item is unavailable or comments are closed.');
      case '42501':
        throw new JournalError(403, 'You no longer have access. Sign in again or contact an administrator.');
      case '23505':
        throw new JournalError(409, 'A matching name or slug already exists.');
      case '23503':
        throw new JournalError(409, 'A linked item is in use or missing. Check the category and tags.');
      case 'P0409':
        throw new JournalError(
          409,
          'This article changed in another session. Copy your edits before reloading.',
        );
      case 'P0429':
        throw new JournalError(429, 'Please wait a minute before commenting again.');
      case 'P0400':
        throw new JournalError(400, error.message);
      default:
        console.error('Journal request failed', endpoint, error.code);
        throw new JournalError(503, unavailable);
    }
  }
  if (data === null) throw new JournalError(404, 'Article not found.');
  return data as unknown as Results[K];
}
