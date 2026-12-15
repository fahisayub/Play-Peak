import { stageForBoxAge, DEFAULT_CURRENCY } from '@playpeak/shared';
import { Types, type Connection } from 'mongoose';
import { defineProductModel } from './product.model';
import type { ProductInput, ProductRepository } from './product.repository';

export function createMongoProductRepository(connection: Connection): ProductRepository {
  const Product = defineProductModel(connection);
  return {
    async addIfMissing(input: ProductInput): Promise<boolean> {
      const { categoryId, ...rest } = input;
      const document = {
        ...rest,
        categoryId: new Types.ObjectId(categoryId),
        nameSearch: input.name.toLowerCase(),
        minAge: stageForBoxAge(input.boxAge).minAge,
        currency: DEFAULT_CURRENCY,
      };
      // Check the same rules as an admin save before writing (DATA-MODEL.md: Mongoose mirrors Zod).
      await new Product(document).validate();
      const result = await Product.updateOne(
        { sku: input.sku },
        { $setOnInsert: document },
        { upsert: true },
      );
      return result.upsertedCount === 1;
    },
  };
}
