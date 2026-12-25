import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { memoryAddresses } from '../route';

function getSessionUser(req: NextRequest) {
  const cookie = req.cookies.get('bz_session');
  if (!cookie?.value) return null;
  try {
    return JSON.parse(cookie.value);
  } catch {
    return null;
  }
}

interface RouteParams {
  params: Promise<{ id: string }>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: { code: 'UNAUTHORIZED', message: 'Login required.' } },
      { status: 401 }
    );
  }

  const { id } = await params;

  try {
    const body = await req.json();

    if (process.env.SUPABASE_SERVICE_ROLE_KEY && UUID_REGEX.test(id)) {
      const supabase = createAdminClient();
      if (body.is_default) {
        await supabase
          .from('addresses')
          .update({ is_default: false })
          .eq('user_id', session.userId);
      }

      const patchPayload = {
        updated_at: new Date().toISOString(),
        ...(body.name !== undefined ? { name: String(body.name) } : {}),
        ...(body.phone !== undefined ? { phone: String(body.phone) } : {}),
        ...(body.line1 !== undefined ? { line1: String(body.line1) } : {}),
        ...(body.line2 !== undefined ? { line2: body.line2 ? String(body.line2) : null } : {}),
        ...(body.landmark !== undefined ? { landmark: body.landmark ? String(body.landmark) : null } : {}),
        ...(body.city !== undefined ? { city: String(body.city) } : {}),
        ...(body.state !== undefined ? { state: String(body.state) } : {}),
        ...(body.pincode !== undefined ? { pincode: String(body.pincode) } : {}),
        ...(body.latitude !== undefined ? { latitude: Number(body.latitude) } : {}),
        ...(body.longitude !== undefined ? { longitude: Number(body.longitude) } : {}),
        ...(body.is_default !== undefined ? { is_default: Boolean(body.is_default) } : {}),
      };

      const { data: updatedRow, error } = await supabase
        .from('addresses')
        .update(patchPayload)
        .eq('id', id)
        .eq('user_id', session.userId)
        .select()
        .maybeSingle();

      if (error) {
        return NextResponse.json(
          { ok: false, error: { code: 'UPDATE_FAILED', message: error.message } },
          { status: 500 }
        );
      }

      if (updatedRow) {
        return NextResponse.json({
          ok: true,
          address: {
            ...updatedRow,
            userId: updatedRow.user_id,
            latitude: Number(updatedRow.latitude),
            longitude: Number(updatedRow.longitude),
          },
        });
      }
    }

    const addresses = memoryAddresses.get(session.userId) || [];
    const idx = addresses.findIndex((a) => a.id === id);

    if (idx === -1) {
      return NextResponse.json(
        { ok: false, error: { code: 'NOT_FOUND', message: 'Address not found.' } },
        { status: 404 }
      );
    }

    if (body.is_default) {
      addresses.forEach((a) => (a.is_default = false));
    }

    const updated = {
      ...addresses[idx],
      ...body,
      id,
      userId: session.userId,
    };

    addresses[idx] = updated;
    memoryAddresses.set(session.userId, addresses);

    return NextResponse.json({ ok: true, address: updated });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { code: 'SERVER_ERROR', message: err.message } },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  const session = getSessionUser(req);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: { code: 'UNAUTHORIZED', message: 'Login required.' } },
      { status: 401 }
    );
  }

  const { id } = await params;

  try {
    if (process.env.SUPABASE_SERVICE_ROLE_KEY && UUID_REGEX.test(id)) {
      const supabase = createAdminClient();
      const { error } = await supabase
        .from('addresses')
        .delete()
        .eq('id', id)
        .eq('user_id', session.userId);

      if (error) {
        return NextResponse.json(
          { ok: false, error: { code: 'DELETE_FAILED', message: error.message } },
          { status: 500 }
        );
      }
    }

    const addresses = memoryAddresses.get(session.userId) || [];
    const filtered = addresses.filter((a) => a.id !== id);
    memoryAddresses.set(session.userId, filtered);

    return NextResponse.json({ ok: true, message: 'Address deleted.' });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { code: 'SERVER_ERROR', message: err.message } },
      { status: 500 }
    );
  }
}
