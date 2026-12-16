'use client';

import { useState } from 'react';
import { PRODUCT_IMAGES, UPLOAD } from '@playpeak/shared';
import { apiRequest } from '@/lib/api/browser-request';
import type { AdminPicture } from './product-types';

interface UploadTicket {
  uploadUrl: string;
  key: string;
  headers: Record<string, string>;
}

/** The headers a browser may set itself; it adds the length on its own. */
const settable = (headers: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(headers).filter(([name]) => name.toLowerCase() === 'content-type'),
  );

async function send(file: File): Promise<AdminPicture | string> {
  if (!(UPLOAD.contentTypes as readonly string[]).includes(file.type))
    return `${file.name}: use a JPG, PNG or WebP picture.`;
  if (file.size > UPLOAD.maxBytes) return `${file.name}: pictures can be up to 2 MB.`;
  const ticket = await apiRequest<UploadTicket>('POST', '/api/v1/admin/uploads', {
    contentType: file.type,
    size: file.size,
  });
  if (!ticket.ok) return ticket.message;
  try {
    const put = await fetch(ticket.data.uploadUrl, {
      method: 'PUT',
      headers: settable(ticket.data.headers),
      body: file,
    });
    if (!put.ok) return `${file.name} did not upload. Try again.`;
  } catch {
    return `${file.name} did not upload. Check your connection and try again.`;
  }
  return { key: ticket.data.key, url: URL.createObjectURL(file), alt: '' };
}

/**
 * The pictures of a product, in order with the main one first. A new picture goes straight to storage with
 * the address the API hands out; the product only keeps its key (ADM-2).
 */
export function usePictureUploads(initial: AdminPicture[]) {
  const [pictures, setPictures] = useState<AdminPicture[]>(initial);
  const [uploading, setUploading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function add(files: File[]) {
    setProblem(null);
    const room = PRODUCT_IMAGES.max - pictures.length;
    if (room <= 0) return setProblem(`Add up to ${PRODUCT_IMAGES.max} pictures.`);
    setUploading(true);
    const added: AdminPicture[] = [];
    const failures: string[] = [];
    for (const file of files.slice(0, room)) {
      const outcome = await send(file);
      if (typeof outcome === 'string') failures.push(outcome);
      else added.push(outcome);
    }
    setUploading(false);
    setPictures((list) => [...list, ...added]);
    if (files.length > room) failures.push(`Only ${room} more fit. The rest were left out.`);
    if (failures.length) setProblem(failures.join(' '));
  }

  const remove = (key: string) => setPictures((list) => list.filter((p) => p.key !== key));
  const makeMain = (key: string) =>
    setPictures((list) => {
      const chosen = list.find((p) => p.key === key);
      return chosen ? [chosen, ...list.filter((p) => p.key !== key)] : list;
    });

  return { pictures, uploading, problem, add, remove, makeMain };
}
