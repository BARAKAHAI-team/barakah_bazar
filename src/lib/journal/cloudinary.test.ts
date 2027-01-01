import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { uploadJournalPhoto } from './cloudinary';

vi.mock('server-only', () => ({}));

const bytes = Uint8Array.of(1, 2, 3);
const api = vi.fn<typeof fetch>();

describe('Journal uploads', () => {
  beforeEach(() => {
    vi.stubEnv('CLOUDINARY_CLOUD_NAME', 'journal-test');
    vi.stubEnv('CLOUDINARY_API_KEY', 'test-key');
    vi.stubEnv('CLOUDINARY_API_SECRET', 'test-secret');
    vi.stubEnv('CLOUDINARY_UPLOAD_PRESET', 'products');
    vi.stubGlobal('fetch', api);
  });
  afterEach(() => {
    api.mockReset();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it('signs the upload on the server and returns only the verified Cloudinary URL and public ID', async () => {
    api.mockImplementationOnce(async (_, init) => {
      const form = init?.body as FormData;
      const public_id = 'barakah_journal/' + form.get('public_id');
      return Response.json({
        public_id,
        version: 123,
        secure_url: 'https://res.cloudinary.com/journal-test/image/upload/v123/' + public_id + '.webp',
        format: 'webp',
      });
    });
    const result = await uploadJournalPhoto(bytes);
    const [endpoint, options] = api.mock.calls[0];
    const form = options?.body as FormData;
    expect(endpoint).toBe('https://api.cloudinary.com/v1_1/journal-test/image/upload');
    expect(options?.method).toBe('POST');
    expect(form.get('api_key')).toBe('test-key');
    expect(form.has('api_secret')).toBe(false);
    expect(form.has('upload_preset')).toBe(false);
    expect(form.get('folder')).toBe('barakah_journal');
    expect(form.get('overwrite')).toBe('false');
    expect(form.get('timestamp')).toMatch(/^\d+$/);
    const data =
      'folder=barakah_journal&overwrite=false&public_id=' +
      form.get('public_id') +
      '&timestamp=' +
      form.get('timestamp');
    expect(form.get('signature')).toBe(
      createHash('sha256')
        .update(data + 'test-secret')
        .digest('hex'),
    );
    const file = form.get('file') as File;
    expect(file.type).toBe('image/webp');
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(bytes);
    expect(result).toEqual({
      publicId: 'barakah_journal/' + form.get('public_id'),
      url:
        'https://res.cloudinary.com/journal-test/image/upload/v123/barakah_journal/' +
        form.get('public_id') +
        '.webp',
    });
  });
  it('rejects missing credentials without uploading or using a storage fallback', async () => {
    vi.stubEnv('CLOUDINARY_API_SECRET', '');
    await expect(uploadJournalPhoto(bytes)).rejects.toMatchObject({ status: 503 });
    expect(api).not.toHaveBeenCalled();
  });
  it('rejects an unrelated delivery host or public ID', async () => {
    api.mockResolvedValueOnce(
      Response.json({
        version: 123,
        format: 'webp',
        public_id: 'other',
        secure_url: 'https://example.org/other.webp',
      }),
    );
    await expect(uploadJournalPhoto(bytes)).rejects.toMatchObject({ status: 502 });
  });
  it('keeps provider and network error details out of responses', async () => {
    api.mockResolvedValueOnce(Response.json({ error: { message: 'private details' } }, { status: 401 }));
    await expect(uploadJournalPhoto(bytes)).rejects.toThrow(/rejected the photo \(HTTP 401\)/);
    api.mockRejectedValueOnce(new Error('private details'));
    await expect(uploadJournalPhoto(bytes)).rejects.toThrow(
      'Cloudinary could not complete this upload. Try again.',
    );
  });
});
