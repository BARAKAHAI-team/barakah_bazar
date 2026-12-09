import { NextResponse } from 'next/server';
import { getHeroSettings } from '@/lib/hero/hero-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getHeroSettings();
    return NextResponse.json(
      { ok: true, settings },
      {
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { message: err.message || 'Failed to fetch hero settings' } },
      { status: 500 }
    );
  }
}
