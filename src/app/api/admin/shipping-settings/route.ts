import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getShippingSettings,
  updateShippingSettings,
} from '@/lib/shipping/shipping-settings';

const schema = z.object({
  chargeShadowfaxFee: z.boolean().optional(),
  freeAboveRupees: z.number().nonnegative().nullable().optional(),
});

export async function GET() {
  try {
    const settings = await getShippingSettings();
    return NextResponse.json({ ok: true, settings });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { message: err?.message || 'Failed to load shipping settings' } },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: 'INVALID_INPUT', issues: parsed.error.issues } },
        { status: 400 }
      );
    }

    const updated = await updateShippingSettings({
      ...parsed.data,
      freeAboveRupees:
        parsed.data.freeAboveRupees && parsed.data.freeAboveRupees > 0
          ? parsed.data.freeAboveRupees
          : null,
    });

    return NextResponse.json({ ok: true, settings: updated });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { message: err?.message || 'Failed to update shipping settings' } },
      { status: 500 }
    );
  }
}
