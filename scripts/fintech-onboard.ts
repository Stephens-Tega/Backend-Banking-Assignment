import { env } from "../src/config/env";
import { logger } from "../src/lib/logger";
import { nibssProvider } from "../src/providers/nibss/nibss.provider";

async function main() {
  const result = await nibssProvider.onboardFintech({
    email: env.NIBSS_FINTECH_EMAIL,
    name: env.NIBSS_FINTECH_NAME
  });

  logger.info(
    {
      result
    },
    "Fintech onboarding request completed."
  );
}

main().catch((error) => {
  logger.error({ err: error }, "Fintech onboarding failed.");
  process.exit(1);
});

