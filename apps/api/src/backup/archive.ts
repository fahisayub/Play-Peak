import { gunzipSync, gzipSync } from 'node:zlib';
import mongoose from 'mongoose';
import type { mongo } from 'mongoose';

type Db = mongo.Db;

const { EJSON } = mongoose.mongo.BSON;

/** One line per document: the collection it belongs to and the document in Extended JSON, which keeps ids and dates exact. */
interface Line {
  c: string;
  d: unknown;
}

/** Every collection of the database as a compressed file of lines. Indexes are not saved: the API builds its own on start. */
export async function exportDatabase(db: Db): Promise<Buffer> {
  const lines: string[] = [];
  const collections = await db.listCollections({}, { nameOnly: true }).toArray();
  for (const { name } of collections) {
    if (name.startsWith('system.')) continue;
    for await (const doc of db.collection(name).find()) {
      lines.push(JSON.stringify({ c: name, d: EJSON.serialize(doc) } satisfies Line));
    }
  }
  return gzipSync(Buffer.from(lines.join('\n')));
}

export interface ImportReport {
  collections: number;
  documents: number;
}

/** True when the database has any document at all, which is the one case a restore refuses (docs/OPERATIONS.md section 5). */
export async function hasDocuments(db: Db): Promise<boolean> {
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
    if (!name.startsWith('system.') && (await db.collection(name).estimatedDocumentCount()) > 0)
      return true;
  }
  return false;
}

/** Puts a file made by `exportDatabase` into an empty database. */
export async function importDatabase(db: Db, file: Buffer): Promise<ImportReport> {
  if (await hasDocuments(db))
    throw new Error('The database is not empty, so nothing was restored.');
  const text = gunzipSync(file).toString();
  const perCollection = new Map<string, Record<string, unknown>[]>();
  for (const raw of text ? text.split('\n') : []) {
    const line = JSON.parse(raw) as Line;
    const docs = perCollection.get(line.c) ?? [];
    docs.push(EJSON.deserialize(line.d as Record<string, unknown>) as Record<string, unknown>);
    perCollection.set(line.c, docs);
  }
  let documents = 0;
  for (const [name, docs] of perCollection) {
    await db.collection(name).insertMany(docs as never[]);
    documents += docs.length;
  }
  return { collections: perCollection.size, documents };
}
