import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var prismaClientGlobal: PrismaClient | undefined;
}

export const prisma =
  globalThis.prismaClientGlobal ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaClientGlobal = prisma;
}

/**
 * Idempotently ensures new nullable columns exist in PostgreSQL on boot
 * so Render deploys never fail with missing-column errors.
 */
export async function ensureSchemaColumns() {
  const statements = [
    'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "city" TEXT',
    'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "country" TEXT',
    'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "countryId" TEXT',
    'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "locationLat" DOUBLE PRECISION',
    'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "locationLon" DOUBLE PRECISION',
    'ALTER TABLE "EventRsvp" ADD COLUMN IF NOT EXISTS "ticketCode" TEXT',
    `CREATE TABLE IF NOT EXISTS "Story" (
      "id" TEXT NOT NULL,
      "userId" TEXT NOT NULL,
      "authorName" TEXT NOT NULL DEFAULT 'Anonymous',
      "authorEmoji" TEXT NOT NULL DEFAULT '🌊',
      "location" TEXT NOT NULL DEFAULT 'Your Sanctuary',
      "title" TEXT NOT NULL,
      "excerpt" TEXT NOT NULL,
      "tag" TEXT NOT NULL DEFAULT '🌱 Therapy Journey',
      "category" TEXT NOT NULL DEFAULT 'anxiety',
      "ageBand" "AgeBand",
      "likes" INTEGER NOT NULL DEFAULT 1,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "Story_pkey" PRIMARY KEY ("id")
    )`,
    'CREATE INDEX IF NOT EXISTS "Story_ageBand_createdAt_idx" ON "Story"("ageBand", "createdAt")',
    'CREATE INDEX IF NOT EXISTS "Story_userId_createdAt_idx" ON "Story"("userId", "createdAt")',
  ];
  for (const sql of statements) {
    await prisma.$executeRawUnsafe(sql);
  }
}
