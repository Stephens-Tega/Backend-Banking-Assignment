process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "file:./test.db";
process.env.JWT_SECRET = "test-secret-123";
process.env.JWT_EXPIRES_IN = "1h";
process.env.NIBSS_PROVIDER_MODE = "mock";
process.env.NIBSS_FINTECH_NAME = "Ace Digital Bank";
process.env.NIBSS_FINTECH_EMAIL = "test@example.com";

const { ensureSqliteSchema } = await import("../src/lib/sqlite-init");
ensureSqliteSchema({ reset: true });

afterAll(async () => {
  const { prisma } = await import("../src/lib/prisma");
  await prisma.$disconnect();
});
