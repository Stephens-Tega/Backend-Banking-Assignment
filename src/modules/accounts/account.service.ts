import { Prisma } from "@prisma/client";

import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { nibssProvider } from "../../providers/nibss/nibss.provider";
import { AppError } from "../../shared/errors/app-error";
import { OPENING_BALANCE_IN_KOBO, koboToNaira } from "../../shared/utils/money";

export async function createCustomerAccount(customerId: string) {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    include: { account: true }
  });

  if (!customer) {
    throw new AppError(404, "Customer record was not found.");
  }

  if (customer.account) {
    throw new AppError(409, "This customer already owns an account.");
  }

  if (customer.verificationStatus !== "VERIFIED") {
    throw new AppError(400, "Customer onboarding verification is incomplete.");
  }

  const providerAccount = await nibssProvider.createAccount({
    kycType: customer.kycType,
    kycId: customer.kycId,
    dob: customer.dob.toISOString().slice(0, 10)
  });

  let openingBalanceInKobo = OPENING_BALANCE_IN_KOBO;
  let openingBalanceSource = "local_seed";

  try {
    const providerBalance = await nibssProvider.getBalance(providerAccount.accountNumber);

    if (providerBalance > 0) {
      openingBalanceInKobo = providerBalance;
      openingBalanceSource = "provider";
    }
  } catch {
    openingBalanceInKobo = OPENING_BALANCE_IN_KOBO;
    openingBalanceSource = "local_seed";
  }

  const account = await prisma.$transaction(async (transactionClient) => {
    const createdAccount = await transactionClient.account.create({
      data: {
        customerId: customer.id,
        accountNumber: providerAccount.accountNumber,
        providerAccountNumber: providerAccount.accountNumber,
        currentBalanceInKobo: openingBalanceInKobo,
        openingBalanceSeeded: true,
        openingBalanceSource
      }
    });

    await transactionClient.transaction.create({
      data: {
        accountId: createdAccount.id,
        reference: `OPEN-${providerAccount.accountNumber}`,
        providerReference: openingBalanceSource === "provider" ? `OPEN-${providerAccount.accountNumber}` : null,
        type: "OPENING_BALANCE",
        direction: "CREDIT",
        amountInKobo: openingBalanceInKobo,
        balanceAfterInKobo: openingBalanceInKobo,
        status: "SUCCESS",
        narration: "Opening balance funding",
        counterpartyName: openingBalanceSource === "provider" ? "NibssByPhoenix Provider Funding" : "Local Seed Funding"
      }
    });

    return createdAccount;
  });

  return serializeAccount(account);
}

export async function getOwnAccount(customerId: string) {
  const account = await prisma.account.findUnique({
    where: { customerId }
  });

  if (!account) {
    throw new AppError(404, "No bank account exists for this customer yet.");
  }

  return serializeAccount(account);
}

export async function getOwnedAccountBalance(customerId: string, accountNumber: string) {
  const account = await getOwnedAccount(customerId, accountNumber);

  let providerBalanceInKobo: number | null = null;

  try {
    providerBalanceInKobo = await nibssProvider.getBalance(account.providerAccountNumber);
  } catch {
    providerBalanceInKobo = null;
  }

  let effectiveBalanceInKobo = account.currentBalanceInKobo;

  if (
    providerBalanceInKobo !== null &&
    (env.NIBSS_PROVIDER_MODE === "mock" || account.openingBalanceSource === "provider")
  ) {
    effectiveBalanceInKobo = providerBalanceInKobo;

    if (providerBalanceInKobo !== account.currentBalanceInKobo) {
      await prisma.account.update({
        where: { id: account.id },
        data: {
          currentBalanceInKobo: providerBalanceInKobo
        }
      });
    }
  }

  return {
    accountNumber: account.accountNumber,
    balance: koboToNaira(effectiveBalanceInKobo),
    balanceInKobo: effectiveBalanceInKobo,
    providerBalance:
      providerBalanceInKobo === null ? null : koboToNaira(providerBalanceInKobo)
  };
}

export async function getOwnedAccount(customerId: string, accountNumber: string) {
  const account = await prisma.account.findFirst({
    where: {
      accountNumber,
      customerId
    }
  });

  if (!account) {
    throw new AppError(404, "The requested account does not belong to the authenticated customer.");
  }

  return account;
}

function serializeAccount(account: Prisma.AccountUncheckedCreateInput & { id: string; accountNumber: string; status: string; currentBalanceInKobo: number; openingBalanceSource?: string | null }) {
  return {
    account: {
      id: account.id,
      accountNumber: account.accountNumber,
      status: account.status,
      openingBalanceSource: account.openingBalanceSource ?? null,
      balance: koboToNaira(account.currentBalanceInKobo),
      balanceInKobo: account.currentBalanceInKobo
    }
  };
}

