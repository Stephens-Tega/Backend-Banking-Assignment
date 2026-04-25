import { prisma } from "../../lib/prisma";
import { nibssProvider } from "../../providers/nibss/nibss.provider";
import { AppError } from "../../shared/errors/app-error";
import { koboToNaira } from "../../shared/utils/money";
import { safeJson } from "../../shared/utils/serialization";

export async function getMyTransactions(customerId: string) {
  const transactions = await prisma.transaction.findMany({
    where: {
      account: {
        customerId
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  return {
    transactions: transactions.map(formatTransaction)
  };
}

export async function getTransactionStatus(customerId: string, reference: string) {
  const transaction = await prisma.transaction.findFirst({
    where: {
      reference,
      account: {
        customerId
      }
    }
  });

  if (!transaction) {
    throw new AppError(404, "Transaction reference was not found for the authenticated customer.");
  }

  let providerStatus: string | null = null;

  try {
    const providerTransaction = await nibssProvider.getTransaction(transaction.providerReference ?? transaction.reference);
    providerStatus = providerTransaction.status;

    if (providerTransaction.status !== transaction.status) {
      await prisma.transaction.update({
        where: { id: transaction.id },
        data: {
          status: providerTransaction.status,
          providerResponse: safeJson(providerTransaction)
        }
      });
    }
  } catch {
    providerStatus = null;
  }

  const refreshedTransaction = await prisma.transaction.findUnique({
    where: { id: transaction.id }
  });

  if (!refreshedTransaction) {
    throw new AppError(404, "Transaction could not be reloaded after provider sync.");
  }

  return {
    transaction: {
      ...formatTransaction(refreshedTransaction),
      providerStatus
    }
  };
}

function formatTransaction(transaction: {
  id: string;
  reference: string;
  providerReference: string | null;
  type: string;
  direction: string;
  amountInKobo: number;
  balanceAfterInKobo: number;
  status: string;
  narration: string | null;
  counterpartyAccountNo: string | null;
  counterpartyName: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: transaction.id,
    reference: transaction.reference,
    providerReference: transaction.providerReference,
    type: transaction.type,
    direction: transaction.direction,
    amount: koboToNaira(transaction.amountInKobo),
    amountInKobo: transaction.amountInKobo,
    balanceAfter: koboToNaira(transaction.balanceAfterInKobo),
    balanceAfterInKobo: transaction.balanceAfterInKobo,
    status: transaction.status,
    narration: transaction.narration,
    counterpartyAccountNumber: transaction.counterpartyAccountNo,
    counterpartyName: transaction.counterpartyName,
    createdAt: transaction.createdAt.toISOString(),
    updatedAt: transaction.updatedAt.toISOString()
  };
}

