import { createHmac, timingSafeEqual } from 'node:crypto';

export const proofCookie = 'bz_journal';
export const proofLifetime = 30 * 86400;
type Identity = { userId: string; phone: string; role: string };

// Bind only the stable OTP identity. A name/email edit must not invalidate the proof.
// Keep the existing shop cookie wire format unchanged.
function sign(identity: Identity, expires: number) {
  const secret = process.env.OTP_HMAC_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return null;
  return createHmac('sha256', secret)
    .update(JSON.stringify(['barakah:journal:v1', identity.userId, identity.phone, identity.role, expires]))
    .digest('base64url');
}

export function issueJournalProof(identity: Identity, now = Date.now()) {
  const expires = now + proofLifetime * 1000;
  const signature = sign(identity, expires);
  return signature ? expires + '.' + signature : null;
}

export function journalIdentity(session?: string, proof?: string, now = Date.now()): Identity | null {
  if (!session || !proof) return null;
  try {
    const { userId, phone, role } = JSON.parse(session);
    if (![userId, phone, role].every((s) => typeof s === 'string' && s.length > 0)) return null;
    const [time, supplied, ...rest] = proof.split('.');
    const expires = Number(time);
    if (rest.length || !supplied || !Number.isSafeInteger(expires) || expires <= now) return null;
    const identity = { userId, phone, role };
    const expected = sign(identity, expires);
    if (!expected || Buffer.byteLength(supplied) !== expected.length) return null;
    return timingSafeEqual(Buffer.from(expected), Buffer.from(supplied)) ? identity : null;
  } catch {
    return null;
  }
}
