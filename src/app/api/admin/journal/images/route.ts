import type { NextRequest } from 'next/server';
import { uploadJournalPhoto } from '@/lib/journal/cloudinary';
import { actor, respond } from '@/lib/journal/http';
import { journal } from '@/lib/journal/server';
import { JournalError } from '@/lib/journal/error';
import { preparePhoto } from '@/lib/journal/image';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  return respond(req, async () => {
    const auth = actor(req, true);
    if (!(await journal('admin', auth))) throw new JournalError(403, 'Administrator access required.');
    if (!req.headers.get('content-type')?.startsWith('multipart/form-data'))
      throw new JournalError(415, 'Choose a photo to upload.');
    if (Number(req.headers.get('content-length')) > 4 * 1024 * 1024 + 16384)
      throw new JournalError(413, 'Choose a smaller image.');
    const file = (await req.formData()).get('file');
    if (!(file instanceof File)) throw new JournalError(400, 'A photo is required.');
    const { data, info } = await preparePhoto(file);
    const { url, publicId } = await uploadJournalPhoto(data);
    try {
      await journal('write', {
        ...auth,
        operation: 'media.save',
        data: { object_key: publicId, url, width: info.width, height: info.height },
      });
    } catch (error) {
      // A timed-out request may already have committed. Never delete a possibly referenced asset.
      console.error('Check journal photo registration', publicId);
      throw error;
    }
    return { url };
  });
}
