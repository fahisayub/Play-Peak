import { Schema, type Connection } from 'mongoose';
import { TEXT_LIMITS } from '@playpeak/shared';
import { registerModel } from '../../platform/database/register-model';
import { baseSchemaOptions } from '../../platform/database/schema-options';

export interface CategoryDoc {
  name: string;
  slug: string;
  description: string;
}

const schema = new Schema<CategoryDoc>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: TEXT_LIMITS.categoryName,
    },
    slug: { type: String, required: true },
    description: { type: String, default: '', maxlength: TEXT_LIMITS.categoryDescription },
  },
  baseSchemaOptions,
);

schema.index({ slug: 1 }, { unique: true });
// Case-insensitive, so "Board Games" and "board games" count as the same name.
schema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export const defineCategoryModel = (connection: Connection) =>
  registerModel<CategoryDoc>(connection, { name: 'Category', schema, collection: 'categories' });
