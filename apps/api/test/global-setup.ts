import { MongoMemoryReplSet } from 'mongodb-memory-server';

let replSet: MongoMemoryReplSet | undefined;

/** Tests use an in-memory replica set and need nothing from the person running them (docs/ARCHITECTURE.md §9). */
export async function setup(): Promise<void> {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  process.env.TEST_MONGODB_URI = replSet.getUri();
}

export async function teardown(): Promise<void> {
  await replSet?.stop();
}
