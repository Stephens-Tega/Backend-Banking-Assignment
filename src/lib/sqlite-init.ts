import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { env } from "../config/env";

type EnsureSqliteSchemaOptions = {
  reset?: boolean;
};

export function ensureSqliteSchema(options: EnsureSqliteSchemaOptions = {}) {
  const databasePath = resolveSqlitePath(env.DATABASE_URL);

  fs.mkdirSync(path.dirname(databasePath), { recursive: true });

  if (options.reset && fs.existsSync(databasePath)) {
    fs.rmSync(databasePath, { force: true });
  }

  const db = new DatabaseSync(databasePath);

  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS "Customer" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "firstName" TEXT NOT NULL,
      "lastName" TEXT NOT NULL,
      "email" TEXT NOT NULL,
      "phone" TEXT NOT NULL,
      "dob" DATETIME NOT NULL,
      "passwordHash" TEXT NOT NULL,
      "kycType" TEXT NOT NULL,
      "kycId" TEXT NOT NULL,
      "verificationStatus" TEXT NOT NULL DEFAULT 'VERIFIED',
      "verifiedAt" DATETIME,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE UNIQUE INDEX IF NOT EXISTS "Customer_email_key" ON "Customer"("email");
    CREATE UNIQUE INDEX IF NOT EXISTS "Customer_kycType_kycId_key" ON "Customer"("kycType", "kycId");

    CREATE TABLE IF NOT EXISTS "Account" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "customerId" TEXT NOT NULL,
      "accountNumber" TEXT NOT NULL,
      "providerAccountNumber" TEXT NOT NULL,
      "status" TEXT NOT NULL DEFAULT 'ACTIVE',
      "currentBalanceInKobo" INTEGER NOT NULL DEFAULT 0,
      "openingBalanceSeeded" BOOLEAN NOT NULL DEFAULT 0,
      "openingBalanceSource" TEXT,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "Account_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
    );

    CREATE UNIQUE INDEX IF NOT EXISTS "Account_customerId_key" ON "Account"("customerId");
    CREATE UNIQUE INDEX IF NOT EXISTS "Account_accountNumber_key" ON "Account"("accountNumber");
    CREATE UNIQUE INDEX IF NOT EXISTS "Account_providerAccountNumber_key" ON "Account"("providerAccountNumber");

    CREATE TABLE IF NOT EXISTS "Transaction" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "accountId" TEXT NOT NULL,
      "reference" TEXT NOT NULL,
      "providerReference" TEXT,
      "type" TEXT NOT NULL,
      "direction" TEXT NOT NULL,
      "amountInKobo" INTEGER NOT NULL,
      "balanceAfterInKobo" INTEGER NOT NULL,
      "status" TEXT NOT NULL,
      "narration" TEXT,
      "counterpartyAccountNo" TEXT,
      "counterpartyName" TEXT,
      "providerResponse" TEXT,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "Transaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account" ("id") ON DELETE CASCADE ON UPDATE CASCADE
    );

    CREATE INDEX IF NOT EXISTS "Transaction_reference_idx" ON "Transaction"("reference");
    CREATE INDEX IF NOT EXISTS "Transaction_accountId_createdAt_idx" ON "Transaction"("accountId", "createdAt");

    CREATE TABLE IF NOT EXISTS "KycAudit" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "customerId" TEXT,
      "email" TEXT,
      "kycType" TEXT NOT NULL,
      "kycId" TEXT NOT NULL,
      "operation" TEXT NOT NULL,
      "success" BOOLEAN NOT NULL,
      "requestPayload" TEXT,
      "responsePayload" TEXT,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "KycAudit_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE
    );

    CREATE INDEX IF NOT EXISTS "KycAudit_kycType_kycId_createdAt_idx" ON "KycAudit"("kycType", "kycId", "createdAt");
  `);

  db.close();
}

function resolveSqlitePath(databaseUrl: string) {
  const normalized = databaseUrl.replace(/^"|"$/g, "");

  if (!normalized.startsWith("file:")) {
    throw new Error(`Unsupported SQLite DATABASE_URL: ${databaseUrl}`);
  }

  const rawPath = normalized.slice("file:".length);

  if (path.isAbsolute(rawPath)) {
    return rawPath;
  }

  const prismaDirectory = path.resolve(process.cwd(), "prisma");
  return path.resolve(prismaDirectory, rawPath.replace(/^\.?[\\/]/, ""));
}
