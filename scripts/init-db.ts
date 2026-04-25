import { logger } from "../src/lib/logger";
import { ensureSqliteSchema } from "../src/lib/sqlite-init";

const reset = process.argv.includes("--reset");

ensureSqliteSchema({ reset });

logger.info({ reset }, "SQLite schema initialised successfully.");
