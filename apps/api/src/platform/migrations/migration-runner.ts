import { Schema, type Connection } from 'mongoose';
import { baseSchemaOptions } from '../database/schema-options';

/** One numbered change to existing data, run once (docs/DATA-MODEL.md §7). */
export interface Migration {
  /** Sortable and never reused, for example `0001-add-gtin-index`. */
  id: string;
  up(connection: Connection): Promise<void>;
}

interface MigrationRecord {
  id: string;
  appliedAt: Date;
}

const schema = new Schema<MigrationRecord>(
  { id: { type: String, required: true }, appliedAt: { type: Date, required: true } },
  baseSchemaOptions,
);
schema.index({ id: 1 }, { unique: true });

/** Runs every migration not yet recorded, in id order, and returns the ids it ran. */
export async function runMigrations(
  connection: Connection,
  migrations: readonly Migration[],
): Promise<string[]> {
  const ids = migrations.map((migration) => migration.id);
  if (new Set(ids).size !== ids.length) throw new Error('Two migrations share an id.');

  const records =
    connection.models.Migration ??
    connection.model<MigrationRecord>('Migration', schema, 'migrations');
  await records.init();
  const done = new Set((await records.find().lean()).map((record) => record.id));
  const ran: string[] = [];

  for (const migration of [...migrations].sort((a, b) => a.id.localeCompare(b.id))) {
    if (done.has(migration.id)) continue;
    await migration.up(connection);
    await records.create({ id: migration.id, appliedAt: new Date() });
    ran.push(migration.id);
  }
  return ran;
}
