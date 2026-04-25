import { prisma } from "../src/lib/prisma";
import { logger } from "../src/lib/logger";
import { ensureSqliteSchema } from "../src/lib/sqlite-init";
import { resetNibssProviderState } from "../src/providers/nibss/nibss.provider";
import { createCustomerAccount } from "../src/modules/accounts/account.service";
import { loginCustomer } from "../src/modules/auth/auth.service";
import { onboardCustomer } from "../src/modules/customers/customer.service";
import { performTransfer } from "../src/modules/transfers/transfer.service";

async function main() {
  ensureSqliteSchema({ reset: true });
  resetNibssProviderState();

  const firstCustomer = await onboardCustomer({
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@example.com",
    phone: "08012345678",
    dob: "1990-01-01",
    password: "password123",
    kycType: "BVN",
    kycId: "12345678901"
  });

  const secondCustomer = await onboardCustomer({
    firstName: "Grace",
    lastName: "Hopper",
    email: "grace@example.com",
    phone: "08087654321",
    dob: "1991-02-02",
    password: "password123",
    kycType: "NIN",
    kycId: "10987654321"
  });

  const adaLogin = await loginCustomer({
    email: "ada@example.com",
    password: "password123"
  });

  const graceLogin = await loginCustomer({
    email: "grace@example.com",
    password: "password123"
  });

  const adaAccount = await createCustomerAccount(adaLogin.customer.id);
  const graceAccount = await createCustomerAccount(graceLogin.customer.id);

  const transfer = await performTransfer(adaLogin.customer.id, {
    fromAccountNumber: adaAccount.account.accountNumber,
    toAccountNumber: graceAccount.account.accountNumber,
    amount: 2500,
    narration: "Demo transfer"
  });

  logger.info(
    {
      firstCustomer,
      secondCustomer,
      adaAccount,
      graceAccount,
      transfer
    },
    "Demo setup completed successfully."
  );

  await prisma.$disconnect();
}

main().catch(async (error) => {
  logger.error({ err: error }, "Demo setup failed.");
  await prisma.$disconnect();
  process.exit(1);
});
