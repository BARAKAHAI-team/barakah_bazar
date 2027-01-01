import sharp from 'sharp';
import { JournalError } from './error';

export async function preparePhoto(file: File) {
  if (file.size < 1 || file.size > 4 * 1024 * 1024)
    throw new JournalError(413, 'Choose an image up to 4 MB.');
  try {
    const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 32_000_000 });
    const { format, pages } = await input.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format) || (pages ?? 1) !== 1) throw new Error('Unsupported image');
    // Rotate from EXIF first. Re-encoding without metadata removes GPS and camera details.
    return await input
      .rotate()
      .resize(2400, 2400, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new JournalError(400, 'Choose a valid, still JPEG, PNG or WebP photo up to 32 megapixels.');
  }
}
