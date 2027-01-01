import type { NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actor, readJson, respond } from '@/lib/journal/http';
import { journal } from '@/lib/journal/server';
import { JournalError } from '@/lib/journal/error';
import {
  commentQuery,
  filters,
  id,
  moderation,
  topic,
  validatePost,
  version,
} from '@/lib/journal/validation';

type Context = { params: Promise<{ resource: string[] }> };

async function handle(req: NextRequest, context: Context) {
  return respond(req, async () => {
    const auth = actor(req, true);
    const { resource } = await context.params;
    const [name, key, extra] = resource;
    if (extra) throw new JournalError(404, 'Unknown resource.');
    const recordId = key && id.parse(key);
    const method = req.method;
    const query = Object.fromEntries(req.nextUrl.searchParams);

    if (method === 'GET') {
      if (name === 'posts' && recordId) return journal('post', { ...auth, id: recordId });
      if (!recordId) {
        if (name === 'posts') return journal('list', { ...filters.parse(query), ...auth });
        if (name === 'topics') return journal('topics', auth);
        if (name === 'comments') return journal('comments', { ...commentQuery.parse(query), ...auth });
      }
    } else {
      const save = (method === 'POST' && !recordId) || (method === 'PUT' && recordId);
      const remove = method === 'DELETE' && recordId;
      async function write(operation: string, data: object = {}) {
        const result = await journal('write', { ...auth, operation, data: { ...data, id: recordId } });
        revalidatePath('/', 'page');
        revalidatePath('/journal', 'layout');
        revalidatePath('/sitemap.xml');
        return result;
      }
      if (name === 'posts') {
        if (remove)
          return write(
            'posts.delete',
            z
              .object({ version })
              .strict()
              .parse(await readJson(req)),
          );
        if (save) {
          const post = validatePost(await readJson(req));
          if (recordId) version.parse(post.version);
          return write('posts.save', post);
        }
      } else if (name === 'comments') {
        if (remove) return write('comments.delete');
        if (method === 'PATCH' && recordId)
          return write('comments.moderate', moderation.parse(await readJson(req)));
      } else if (name === 'categories' || name === 'tags') {
        if (remove) return write(name + '.delete');
        if (save) return write(name + '.save', topic.parse(await readJson(req)));
      }
    }
    throw new JournalError(404, 'Unknown journal action.');
  });
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
