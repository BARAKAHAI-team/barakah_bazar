import { proofCookie } from '@/lib/journal/session-proof';
import { NextResponse } from 'next/server';

export async function POST() {
  const response = NextResponse.json({ ok: true, message: 'Logged out successfully.' });
  response.cookies.set('bz_session', '', {
    httpOnly: true,
    path: '/',
    maxAge: 0,
  });
  response.cookies.set('bz_auth', '', {
    httpOnly: false,
    path: '/',
    maxAge: 0,
  });
  response.cookies.set(proofCookie, '', { httpOnly: true, path: '/', maxAge: 0 });
  return response;
}
