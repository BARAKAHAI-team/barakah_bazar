import type { NextRequest } from 'next/server';
import { actor, readJson, respond } from '@/lib/journal/http';
import { journal } from '@/lib/journal/server';
import { comment, pagination, slug } from '@/lib/journal/validation';

type Context = { params: Promise<{ slug: string }> };

export async function GET(req: NextRequest, ctx: Context) {
  return respond(req, async () =>
    journal('comments', {
      ...pagination.strict().parse(Object.fromEntries(req.nextUrl.searchParams)),
      slug: slug.parse((await ctx.params).slug),
    }),
  );
}

export async function POST(req: NextRequest, ctx: Context) {
  return respond(req, async () =>
    journal('comment', {
      ...actor(req, false),
      ...comment.parse(await readJson(req)),
      slug: slug.parse((await ctx.params).slug),
    }),
  );
}
