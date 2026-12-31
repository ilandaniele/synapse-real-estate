import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, createTestDatabase, migrate, organizations, type TestDatabase } from "../src";

const adminUrl = process.env.PG_TEST_URL;

describe.skipIf(!adminUrl)("migrate on Postgres", () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase(adminUrl!);
  });

  afterAll(async () => {
    await database.drop();
  });

  it("lets several services migrate the same empty database at once", async () => {
    const services = await Promise.all(Array.from({ length: 4 }, () => createDb(database.url)));
    try {
      await Promise.all(services.map(({ db }) => migrate(db)));
      expect(await services[0]!.db.select().from(organizations)).toEqual([]);
    } finally {
      await Promise.all(services.map((service) => service.close()));
    }
  });
});
