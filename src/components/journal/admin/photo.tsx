'use client';

import { useEffect, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import type { ImageChoice } from '@/lib/journal/types';
import { api } from '@/lib/journal/api';
import { Input } from '@/components/ui/Input';
import { Button } from '../button';
import { Alert } from '../feedback';
import { Picture } from '../picture';
import { Dialog } from './dialog';

// Keep requests below common serverless body limits. Only larger originals
// need client compression. The server validates and normalizes every upload.
async function transferFile(file: File) {
  if (file.size <= 4 * 1024 * 1024) return file;
  const image = await createImageBitmap(file);
  try {
    if (image.width * image.height > 32_000_000) throw new Error('Use a photo up to 32 megapixels.');
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This device could not resize the photo. Choose one under 4 MB.');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.91, 0.78]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
      if (blob && blob.size <= 4 * 1024 * 1024) return new File([blob], 'photo.webp', { type: blob.type });
    }
    throw new Error('The photo could not be compressed. Choose one under 4 MB.');
  } finally {
    image.close();
  }
}

// The preview stays local until insertion. No media catalogue or preliminary upload.
async function upload(file: File) {
  const form = new FormData();
  form.append('file', await transferFile(file));
  const { url } = await api<{ url: string }>('/api/admin/journal/images', { method: 'POST', body: form });
  return url;
}

type PhotoProps = {
  initial?: ImageChoice;
  cover?: boolean;
  close: () => void;
  select: (value: ImageChoice) => void;
};

export function ImagePicker({ initial, cover, close, select }: PhotoProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const src = preview || initial?.src;
  return (
    <Dialog title={cover ? 'Cover image' : 'Article image'} close={close} busy={busy}>
      <form
        className="stack"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          if (!file && !initial) return setError('Choose a photo first.');
          const data = new FormData(event.currentTarget);
          const alt = String(data.get('alt') || '').trim();
          if (!alt) return setError('Describe this photo for screen readers.');
          setBusy(true);
          setError('');
          try {
            const url = file ? await upload(file) : initial!.src;
            select({
              src: url,
              alt,
              title: String(data.get('caption') || '').trim(),
              size: (data.get('size') || 'column') as ImageChoice['size'],
            });
            close();
          } catch (err) {
            setBusy(false);
            setError(err instanceof Error ? err.message : 'Could not upload the image.');
          }
        }}
      >
        <label className="photo-file">
          <span className="actions">
            <ImagePlus size={17} /> {src ? 'Replace photo' : 'Choose a photo from your device'}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/webp,image/png"
            disabled={busy}
            onChange={(event) => {
              const selected = event.currentTarget.files?.[0];
              if (!selected) return;
              setFile(null);
              setPreview('');
              if (
                !['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) ||
                !selected.size ||
                selected.size > 6 * 1024 * 1024
              ) {
                event.currentTarget.value = '';
                setError('Choose a JPEG, PNG or WebP photo up to 6 MB.');
                return;
              }
              setError('');
              setFile(selected);
              setPreview(URL.createObjectURL(selected));
            }}
          />
          <small>
            JPEG, PNG or WebP up to 6 MB and 32 megapixels. Cloudinary photos have public URLs, even in
            drafts.
          </small>
        </label>
        {src && (
          <div className="picked">
            <Picture src={src} alt="Selected photo" />
          </div>
        )}
        <label>
          Alternative text
          <Input
            name="alt"
            required
            disabled={busy}
            maxLength={200}
            defaultValue={initial?.alt}
            placeholder="Describe what is in the photo"
          />
        </label>
        <label>
          Caption (optional)
          <Input name="caption" disabled={busy} defaultValue={initial?.title ?? ''} maxLength={300} />
        </label>
        {!cover && (
          <label>
            Image width
            <select name="size" className="control" disabled={busy} defaultValue={initial?.size || 'column'}>
              <option value="column">Text column</option>
              <option value="wide">Wide</option>
              <option value="small">Small, centred</option>
            </select>
          </label>
        )}
        <Alert message={error} />
        <Button type="submit" disabled={busy || !src}>
          {busy ? 'Saving photo…' : cover ? 'Use as cover' : initial ? 'Update image' : 'Insert image'}
        </Button>
      </form>
    </Dialog>
  );
}
