import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getCollectionsDisplaySettings,
  updateCollectionsDisplaySettings,
} from '@/lib/catalog/collections-display';
import { revalidateStorefront } from '@/lib/cache/revalidate-storefront';

const framingPrefSchema = z.object({
  imageFit: z.enum(['contain', 'cover']),
  imagePosition: z.enum(['top', 'center', 'bottom']),
});

const updateDisplaySchema = z.object({
  eyebrow: z.string().min(1).max(120).optional(),
  title: z.string().min(1).max(120).optional(),
  subtitle: z.string().max(400).optional(),
  cardAspectRatio: z.enum(['4/5', '1/1', '4/3', 'auto']).optional(),
  defaultImageFit: z.enum(['contain', 'cover']).optional(),
  defaultImagePosition: z.enum(['top', 'center', 'bottom']).optional(),
  bySlug: z.record(z.string(), framingPrefSchema).optional(),
  slugPref: z
    .object({
      slug: z.string().min(1),
      imageFit: z.enum(['contain', 'cover']),
      imagePosition: z.enum(['top', 'center', 'bottom']),
    })
    .optional(),
  removeSlugPref: z.string().optional(),
});

export async function GET() {
  try {
    const settings = await getCollectionsDisplaySettings();
    return NextResponse.json({ ok: true, settings });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { message: err?.message || 'Failed to load collection display settings' } },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = updateDisplaySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: 'INVALID_INPUT', issues: parsed.error.issues } },
        { status: 400 }
      );
    }

    const updated = await updateCollectionsDisplaySettings(parsed.data);
    revalidateStorefront({ categorySlug: parsed.data.slugPref?.slug || null });
    return NextResponse.json({ ok: true, settings: updated });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { message: err?.message || 'Failed to save collection display settings' } },
      { status: 500 }
    );
  }
}
