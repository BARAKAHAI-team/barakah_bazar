import React from 'react';
import clsx from 'clsx';
import type { ResolvedCategoryCardFrame } from '@/lib/catalog/collections-display-shared';

interface CategoryCardImageProps {
  imgUrl: string;
  alt: string;
  frame: ResolvedCategoryCardFrame;
  hoverZoom?: boolean;
}

/**
 * Shared responsive frame renderer for collection/category cards on both the storefront
 * homepage and the Admin live preview so uncropped `contain` and focal-aligned `cover`
 * framing behave identically.
 */
export const CategoryCardImage: React.FC<CategoryCardImageProps> = ({
  imgUrl,
  alt,
  frame,
  hoverZoom = true,
}) => {
  return (
    <div
      className={clsx(
        'relative w-full overflow-hidden bg-[#f4eee3]',
        frame.isAutoAspect ? '' : frame.aspectClass
      )}
    >
      {frame.isAutoAspect ? (
        <img
          src={imgUrl}
          alt={alt}
          className={clsx(
            'w-full h-auto block transition-transform duration-500 ease-out',
            hoverZoom && 'group-hover:scale-[1.03]'
          )}
        />
      ) : frame.imageFit === 'contain' ? (
        <>
          <img
            src={imgUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-25 pointer-events-none select-none"
          />
          <img
            src={imgUrl}
            alt={alt}
            className={clsx(
              'relative z-10 w-full h-full object-contain transition-transform duration-500 ease-out',
              hoverZoom && 'group-hover:scale-[1.03]'
            )}
          />
        </>
      ) : (
        <img
          src={imgUrl}
          alt={alt}
          className={clsx(
            'w-full h-full object-cover transition-transform duration-500 ease-out',
            frame.positionClass,
            hoverZoom && 'group-hover:scale-105'
          )}
        />
      )}
    </div>
  );
};
