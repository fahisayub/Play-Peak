export interface UploadTicket {
  /** Where the image will live. Saved on the product; never a full address (Q39). */
  key: string;
  /** Send the file here with PUT and exactly these headers. */
  url: string;
  headers: Record<string, string>;
  expiresInSeconds: number;
}

export interface StoredObject {
  size: number;
  contentType: string;
}

/** Our interface for image files. Only an adapter knows which service holds them. */
export interface ImageStorage {
  /** Refuses a type or size outside `UPLOAD` in the shared package. */
  createUploadUrl(input: { contentType: string; size: number }): Promise<UploadTicket>;
  publicUrl(key: string): string;
  /** `null` when the file is not there. */
  stat(key: string): Promise<StoredObject | null>;
  /** The first bytes of the file, to check it really is the image type it claims. */
  readStart(key: string, bytes: number): Promise<Buffer>;
  /** Server-side upload, used by the seed script. */
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Removing a file that is not there is not an error. */
  delete(key: string): Promise<void>;
}
