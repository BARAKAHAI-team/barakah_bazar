'use client';

import { BookOpen } from 'lucide-react';
import type { Story } from '@/lib/journal/types';

type PictureProps = { src: string; alt: string; eager?: boolean; focus?: string; sizes?: string };

export function Picture({ src, alt, eager, focus = 'center', sizes }: PictureProps) {
  const style = { objectPosition: 'center ' + focus };
  const cloud = /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/v\d+\/barakah_journal\//i.test(
    src,
  );
  const srcSet = cloud
    ? [400, 640, 960, 1280, 1600, 2160]
        .map(
          (width) =>
            src.replace('/image/upload/', '/image/upload/f_auto,q_auto,c_limit,w_' + width + '/') +
            ' ' +
            width +
            'w',
        )
        .join(', ')
    : undefined;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary serves the responsive variants directly.
    <img
      src={src}
      alt={alt}
      style={style}
      srcSet={srcSet}
      sizes={srcSet ? (sizes ?? '(max-width: 960px) 100vw, 960px') : undefined}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={(event) => {
        // If the account restricts transformations, use the original, already optimized WebP.
        const image = event.currentTarget;
        if (image.hasAttribute('srcset')) {
          image.removeAttribute('srcset');
          image.removeAttribute('sizes');
          image.src = src;
        }
      }}
    />
  );
}

export function Cover({ story, eager = false }: { story: Story; eager?: boolean }) {
  return (
    <div className="cover">
      {story.cover_url ? (
        <Picture
          src={story.cover_url}
          alt={story.cover_alt}
          focus={story.cover_focus}
          eager={eager}
          sizes={
            eager
              ? '(max-width: 780px) 100vw, 720px'
              : '(max-width: 680px) 100vw, (max-width: 980px) 50vw, 410px'
          }
        />
      ) : (
        <span className="cover-mark" aria-hidden="true">
          <BookOpen strokeWidth={1.2} />
          <i>Barakah</i>
        </span>
      )}
    </div>
  );
}
