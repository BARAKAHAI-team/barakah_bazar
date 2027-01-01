import 'server-only';
import { z } from 'zod';
import type { NextRequest } from 'next/server';
import { JournalError } from './error';
import { journalIdentity, proofCookie } from './session-proof';

type Cookies = { get(name: string): { value: string } | undefined };
export function identity(cookies: Cookies) {
  return journalIdentity(cookies.get('bz_session')?.value, cookies.get(proofCookie)?.value);
}

export function actor(request: NextRequest, admin: boolean) {
  const user = identity(request.cookies);
  if (!user) throw new JournalError(401, 'Sign out and sign back in to continue.');
  if (admin && user.role !== 'admin') throw new JournalError(403, 'Administrator access required.');
  if (!z.uuid().safeParse(user.userId).success)
    throw new JournalError(
      503,
      'Your account needs a Supabase profile. Check the connection and sign in again.',
    );
  const admins = (process.env.ADMIN_PHONE_NUMBERS || '').split(',').map((value) => value.trim());
  return { actor: user.userId, phone: user.phone, allowlisted: admin && admins.includes(user.phone) };
}

export async function readJson(req: NextRequest) {
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
    throw new JournalError(415, 'Expected JSON.');
  const limit = 1024 * 1024;
  if (Number(req.headers.get('content-length')) > limit) throw new JournalError(413, 'Article too large.');
  const text = await req.text();
  if (Buffer.byteLength(text) > limit) throw new JournalError(413, 'Article too large.');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new JournalError(400, 'Invalid JSON.');
  }
}

export async function respond(req: NextRequest, run: () => Promise<unknown>) {
  const headers = { 'Cache-Control': 'private, no-store' };
  try {
    if (req.method !== 'GET') {
      const origin = req.headers.get('origin');
      if (
        req.headers.get('sec-fetch-site') === 'cross-site' ||
        (origin &&
          origin !== req.nextUrl.origin &&
          origin !== process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, ''))
      )
        throw new JournalError(403, 'Please use the store website for this action.');
    }
    return Response.json(await run(), { headers });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      const field = issue?.path.join('.');
      return Response.json(
        { error: { message: (field ? field + ' — ' : '') + issue.message } },
        { status: 400, headers },
      );
    }
    const known = error instanceof JournalError;
    if (!known) console.error('Unexpected journal failure', error instanceof Error ? error.name : 'unknown');
    return Response.json(
      { error: { message: known ? error.message : 'Journal request failed. Please try again.' } },
      { status: known ? error.status : 500, headers },
    );
  }
}
