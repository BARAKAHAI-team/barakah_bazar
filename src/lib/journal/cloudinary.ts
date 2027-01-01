import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { JournalError } from './error';

const uploadResult = z.object({
  public_id: z.string(),
  secure_url: z.string(),
  version: z.number().int().positive(),
  format: z.literal('webp'),
});

// Only the journal admin endpoint calls this, after validating and re-encoding the photo.
export async function uploadJournalPhoto(data: Uint8Array) {
  const cloud =
    process.env.CLOUDINARY_CLOUD_NAME?.trim() || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloud || !/^[a-z0-9_-]+$/i.test(cloud) || !key || !secret)
    throw new JournalError(503, 'Check the Cloudinary cloud name, API key and API secret on the server.');

  // Keep journal public IDs separate from product images. Do not apply the shop's product preset.
  const fields = {
    folder: 'barakah_journal',
    overwrite: 'false',
    public_id: randomUUID(),
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const params = Object.entries(fields).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const toSign = params.map(([name, value]) => name + '=' + value).join('&');
  const signature = createHash('sha256')
    .update(toSign + secret)
    .digest('hex');

  const form = new FormData();
  for (const [name, value] of params) form.set(name, value);
  form.set('api_key', key);
  form.set('signature', signature);
  form.set('file', new Blob([new Uint8Array(data)], { type: 'image/webp' }), fields.public_id + '.webp');

  let responseBody: unknown;
  try {
    const response = await fetch('https://api.cloudinary.com/v1_1/' + cloud + '/image/upload', {
      method: 'POST',
      body: form,
      redirect: 'error',
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok)
      throw new JournalError(
        502,
        'Cloudinary rejected the photo (HTTP ' + response.status + '). Check upload settings and try again.',
      );
    responseBody = await response.json();
  } catch (error) {
    if (error instanceof JournalError) throw error;
    throw new JournalError(503, 'Cloudinary could not complete this upload. Try again.');
  }
  const result = uploadResult.safeParse(responseBody).data;
  const publicId = fields.folder + '/' + fields.public_id;
  const url =
    'https://res.cloudinary.com/' + cloud + '/image/upload/v' + result?.version + '/' + publicId + '.webp';
  if (!result || result.public_id !== publicId || result.secure_url !== url)
    throw new JournalError(
      502,
      'Cloudinary returned an unexpected image address. Check the account settings.',
    );
  return { url, publicId };
}
