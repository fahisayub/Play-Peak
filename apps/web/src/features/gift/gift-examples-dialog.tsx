'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { giftStyleLabel, type GiftStyleId } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  CHOOSE_STYLE,
  EXAMPLES_BUTTON,
  EXAMPLES_CLOSE,
  EXAMPLES_NEXT,
  EXAMPLES_PREVIOUS,
  EXAMPLES_TITLE,
  EXAMPLE_BADGE,
  GOOD_TO_KNOW,
  GOOD_TO_KNOW_HEADING,
  exampleCounter,
} from './gift-copy';
import { BY_HAND_PHOTO, styleCopy } from './gift-photos';

interface GiftExamplesDialogProps {
  style: GiftStyleId;
  onChoose: (style: GiftStyleId) => void;
}

/** Three photos of the style and one of wrapping by hand, each captioned and labelled as an example (GIFT-7). */
export function GiftExamplesDialog({ style, onChoose }: GiftExamplesDialogProps) {
  const label = giftStyleLabel(style);
  const photos = [...styleCopy(style).photos, BY_HAND_PHOTO];
  const [index, setIndex] = useState(0);
  const step = (by: number) => setIndex((now) => (now + by + photos.length) % photos.length);
  const photo = photos[index]!;
  return (
    <Dialog onOpenChange={() => setIndex(0)}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="small"
          aria-label={`${EXAMPLES_BUTTON}: ${label}`}
        >
          {EXAMPLES_BUTTON}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[90dvh] w-[min(640px,calc(100%-32px))] overflow-y-auto"
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') step(1);
          if (event.key === 'ArrowLeft') step(-1);
        }}
      >
        <DialogTitle>{EXAMPLES_TITLE(label)}</DialogTitle>
        <DialogDescription>{styleCopy(style).summary}</DialogDescription>
        <figure className="mt-4 flex flex-col gap-2">
          <div className="relative overflow-hidden rounded-field bg-paper-2">
            <img
              src={photo.src}
              alt={photo.alt}
              width={900}
              height={600}
              decoding="async"
              className="aspect-[3/2] w-full object-contain"
            />
            <span className="absolute bottom-2 left-2 rounded-field bg-card px-2 py-0.5 text-[0.9375rem]">
              {EXAMPLE_BADGE}
            </span>
          </div>
          <figcaption className="text-[0.9375rem]">{photo.caption}</figcaption>
        </figure>
        <div className="mt-3 flex items-center justify-between gap-3">
          <Button type="button" size="small" onClick={() => step(-1)}>
            <ChevronLeft className="size-5" aria-hidden="true" />
            <span className="sr-only">{EXAMPLES_PREVIOUS}</span>
          </Button>
          <p aria-live="polite" className="tabular-nums">
            {exampleCounter(index + 1, photos.length)}
          </p>
          <Button type="button" size="small" onClick={() => step(1)}>
            <ChevronRight className="size-5" aria-hidden="true" />
            <span className="sr-only">{EXAMPLES_NEXT}</span>
          </Button>
        </div>
        <h3 className="mt-5 text-xl">{GOOD_TO_KNOW_HEADING}</h3>
        <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[0.9375rem]">
          {GOOD_TO_KNOW.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {EXAMPLES_CLOSE}
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button type="button" variant="primary" onClick={() => onChoose(style)}>
              {CHOOSE_STYLE(label)}
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
