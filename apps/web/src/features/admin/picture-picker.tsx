'use client';

import { useId } from 'react';
import { PRODUCT_IMAGES } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/features/catalogue/product-image';
import type { AdminPicture } from './product-types';
import type { usePictureUploads } from './use-picture-uploads';

type Uploads = ReturnType<typeof usePictureUploads>;

/** One to six pictures, the first is the main one. Each picture's description is the product's name. */
export function PicturePicker({
  uploads,
  name,
  error,
}: {
  uploads: Uploads;
  name: string;
  error?: string | undefined;
}) {
  const inputId = useId();
  const message = error ?? uploads.problem;
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 font-semibold">
        Pictures ({uploads.pictures.length} of {PRODUCT_IMAGES.max})
      </legend>
      <p className="text-[0.9375rem] text-ink-soft">
        JPG, PNG or WebP, up to 2 MB each. The first picture is the main one.
      </p>
      {uploads.pictures.length > 0 ? (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
          {uploads.pictures.map((picture: AdminPicture, index) => (
            <li
              key={picture.key}
              className="flex flex-col gap-2 rounded-card border border-rule bg-card p-2"
            >
              <ProductImage
                src={picture.url}
                alt={picture.alt || name || 'Product picture'}
                sizes="(min-width: 768px) 160px, 50vw"
              />
              <p className="text-center text-[0.9375rem] font-semibold">
                {index === 0 ? 'Main' : `Picture ${index + 1}`}
              </p>
              <div className="flex flex-col gap-1">
                {index > 0 ? (
                  <Button type="button" size="small" onClick={() => uploads.makeMain(picture.key)}>
                    Make main
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="small"
                  variant="destructive"
                  onClick={() => uploads.remove(picture.key)}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <div>
        <input
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          disabled={uploads.uploading || uploads.pictures.length >= PRODUCT_IMAGES.max}
          onChange={(event) => {
            void uploads.add(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
        <Button
          type="button"
          loading={uploads.uploading}
          disabled={uploads.pictures.length >= PRODUCT_IMAGES.max}
          onClick={() => document.getElementById(inputId)?.click()}
        >
          Add pictures
        </Button>
      </div>
      {message ? (
        <p role="alert" className="text-[0.9375rem] text-red">
          {message}
        </p>
      ) : null}
    </fieldset>
  );
}
