import { issueJournalProof, proofCookie, proofLifetime } from '@/lib/journal/session-proof';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizeIndianPhone } from '@/lib/auth/phone';
import { verifyOtpHash } from '@/lib/auth/otp';
import { memoryOtpStore } from '../request/route';
import { createAdminClient } from '@/lib/supabase/admin';

const verifySchema = z.object({
  phone: z.string().min(10),
  otp: z.string().length(6),
});

export const memoryProfiles: Map<string, { id: string; phone: string; name: string | null; email: string | null; profile_completed: boolean }> = new Map();

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: 'INVALID_INPUT', message: 'Valid phone and 6-digit OTP required.' } },
        { status: 400 }
      );
    }

    const normalizedPhone = normalizeIndianPhone(parsed.data.phone);
    if (!normalizedPhone) {
      return NextResponse.json(
        { ok: false, error: { code: 'INVALID_PHONE', message: 'Invalid phone number format.' } },
        { status: 400 }
      );
    }

    // 1. Check Supabase otp_requests first (works across serverless & Turbopack chunks)
    let dbOtpRecord: any = null;
    if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      try {
        const supabaseAdmin = createAdminClient() as any;
        const { data } = await supabaseAdmin
          .from('otp_requests')
          .select('*')
          .eq('phone', normalizedPhone)
          .is('consumed_at', null)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (data) dbOtpRecord = data;
      } catch (err) {
        console.warn('Supabase otp_requests lookup fallback:', err);
      }
    }

    const memRecord = memoryOtpStore.get(normalizedPhone);
    if (!dbOtpRecord && !memRecord) {
      return NextResponse.json(
        { ok: false, error: { code: 'OTP_NOT_FOUND', message: 'No OTP request found. Please request a new OTP.' } },
        { status: 404 }
      );
    }

    const expiresAtMs = dbOtpRecord ? new Date(dbOtpRecord.expires_at).getTime() : memRecord!.expiresAt;
    const attemptsCount = dbOtpRecord ? dbOtpRecord.attempts : memRecord!.attempts;
    const storedHash = dbOtpRecord ? dbOtpRecord.otp_hash : memRecord!.hash;

    // Check expiry
    if (Date.now() > expiresAtMs) {
      memoryOtpStore.delete(normalizedPhone);
      return NextResponse.json(
        { ok: false, error: { code: 'OTP_EXPIRED', message: 'This OTP has expired. Please request a new one.' } },
        { status: 400 }
      );
    }

    // Check attempts
    if (attemptsCount >= 5) {
      memoryOtpStore.delete(normalizedPhone);
      return NextResponse.json(
        { ok: false, error: { code: 'MAX_ATTEMPTS', message: 'Too many incorrect attempts. This code is locked.' } },
        { status: 429 }
      );
    }

    const secret = process.env.OTP_HMAC_SECRET || 'dev-otp-hmac-secret-at-least-16-chars';
    const isValid = verifyOtpHash(secret, normalizedPhone, parsed.data.otp, storedHash);

    if (!isValid) {
      if (memRecord) memRecord.attempts += 1;
      if (dbOtpRecord && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        try {
          const supabaseAdmin = createAdminClient() as any;
          await supabaseAdmin
            .from('otp_requests')
            .update({ attempts: attemptsCount + 1 })
            .eq('id', dbOtpRecord.id);
        } catch {}
      }
      return NextResponse.json(
        { ok: false, error: { code: 'WRONG_OTP', message: 'Incorrect OTP. Please try again.' } },
        { status: 400 }
      );
    }

    // Successfully verified -> consume code
    memoryOtpStore.delete(normalizedPhone);
    if (dbOtpRecord && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const supabaseAdmin = createAdminClient() as any;
        await supabaseAdmin
          .from('otp_requests')
          .update({ consumed_at: new Date().toISOString() })
          .eq('id', dbOtpRecord.id);
      } catch {}
    }

    // Profile lookup or creation
    let userId = '';
    let profileCompleted = false;
    let userName: string | null = null;
    let userEmail: string | null = null;
    let profileRole: string | null = null;

    // Check Supabase if configured
    try {
      if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
        const supabaseAdmin = createAdminClient();
        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('*')
          .eq('phone', normalizedPhone)
          .single();

        if (profile) {
          userId = profile.id;
          userName = profile.name;
          userEmail = profile.email;
          profileCompleted = profile.profile_completed;
          profileRole = (profile as any).role || null;
        } else {
          // Synthetic email per CONTEXT.md 9.3
          const digits = normalizedPhone.replace(/\D/g, '');
          const syntheticEmail = `${digits}@phone.barakah.invalid`;

          const { data: authUser, error: authErr } = await supabaseAdmin.auth.admin.createUser({
            phone: normalizedPhone,
            phone_confirm: true,
            email: syntheticEmail,
            email_confirm: true,
          });

          if (authUser?.user) {
            userId = authUser.user.id;
            await supabaseAdmin.from('profiles').insert({
              id: userId,
              phone: normalizedPhone,
              profile_completed: false,
            });
          }
        }
      }
    } catch {
      // Memory fallback
    }

    // Determine admin role from environment whitelist or profile
    const adminPhones = (process.env.ADMIN_PHONE_NUMBERS || '')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    let role =
      adminPhones.includes(normalizedPhone) || profileRole === 'admin'
        ? 'admin'
        : profileRole || 'customer';

    // If fallback memory is used
    if (!userId) {
      let existing = memoryProfiles.get(normalizedPhone);
      if (!existing) {
        existing = {
          id: `usr_${Math.random().toString(36).substring(2, 10)}`,
          phone: normalizedPhone,
          name: null,
          email: null,
          profile_completed: false,
        };
        memoryProfiles.set(normalizedPhone, existing);
      }
      userId = existing.id;
      userName = existing.name;
      userEmail = existing.email;
      profileCompleted = existing.profile_completed;
    }

    const isAdmin = role === 'admin';

    // Set HTTP-only session cookie
    const response = NextResponse.json({
      ok: true,
      profileCompleted,
      userId,
      phone: normalizedPhone,
      role,
      isAdmin,
    });

    const sessionPayload = JSON.stringify({
      userId,
      phone: normalizedPhone,
      name: userName,
      email: userEmail,
      profileCompleted,
      role,
      isAdmin,
    });

    const isSecure =
      req.nextUrl.protocol === 'https:' ||
      req.headers.get('x-forwarded-proto') === 'https';

    response.cookies.set('bz_session', sessionPayload, {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });

    const proof = issueJournalProof({ userId, phone: normalizedPhone, role });
    response.cookies.set(proofCookie, proof ?? '', {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      path: '/',
      maxAge: proof ? proofLifetime : 0,
    });

    // Non-sensitive client indicator cookie so client guards know a session exists before /api/me finishes
    response.cookies.set('bz_auth', '1', {
      httpOnly: false,
      secure: isSecure,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { code: 'SERVER_ERROR', message: err.message || 'Verification failed' } },
      { status: 500 }
    );
  }
}
