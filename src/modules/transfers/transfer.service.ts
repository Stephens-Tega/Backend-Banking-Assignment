import { prisma } from "../../lib/prisma";
import { nibssProvider } from "../../providers/nibss/nibss.provider";
import { AppError } from "../../shared/errors/app-error";
import { koboToNaira, nairaToKobo } from "../../shared/utils/money";
import { safeJson } from "../../shared/utils/serialization";
import { TransferInput } from "./transfer.schemas";

export async function nameEnquiry(accountNumber: string) {
  const result = await nibssProvider.getAccountName(accountNumber);

  return {
    recipient: result
  };
}

export async function performTransfer(customerId: string, input: TransferInput) {
  if (input.fromAccountNumber === input.toAccountNumber) {
    throw new AppError(400, "Source and destination accounts must be different.");
  }

  const sourceAccount = await prisma.account.findFirst({
    where: {
      accountNumber: input.fromAccountNumber,
      customerId
    },
    include: {
      customer: true
    }
  });

  if (!sourceAccount) {
    throw new AppError(404, "The source account does not belong to the authenticated customer.");
  }

  const amountInKobo = nairaToKobo(input.amount);

  if (sourceAccount.currentBalanceInKobo < amountInKobo) {
    throw new AppError(400, "Insufficient balance for this transfer.");
  }

  const recipient = await nibssProvider.getAccountName(input.toAccountNumber);
  const provisionalReference = `LOCAL-${Date.now()}-${Math.floor(Math.random() * 10_000)}`;

  const pendingTransaction = await prisma.transaction.create({
    data: {
      accountId: sourceAccount.id,
      reference: provisionalReference,
      type: "TRANSFER",
      direction: "DEBIT",
      amountInKobo,
      balanceAfterInKobo: sourceAccount.currentBalanceInKobo,
      status: "PENDING",
      narration: input.narration,
      counterpartyAccountNo: input.toAccountNumber,
      counterpartyName: recipient.accountName
    }
  });

  try {
    const providerTransfer = await nibssProvider.transfer({
      fromAccountNumber: input.fromAccountNumber,
      toAccountNumber: input.toAccountNumber,
      amountInKobo,
      narration: input.narration
    });

    const recipientAccount = await prisma.account.findUnique({
      where: {
        accountNumber: input.toAccountNumber
      },
      include: {
        customer: true
      }
    });

    const senderBalanceAfter = sourceAccount.currentBalanceInKobo - amountInKobo;
    const sharedReference = providerTransfer.reference ?? provisionalReference;

    await prisma.$transaction(async (transactionClient) => {
      await transactionClient.account.update({
        where: { id: sourceAccount.id },
        data: {
          currentBalanceInKobo: senderBalanceAfter
        }
      });

      await transactionClient.transaction.update({
        where: { id: pendingTransaction.id },
        data: {
          reference: sharedReference,
          providerReference: providerTransfer.providerReference,
          status: "SUCCESS",
          balanceAfterInKobo: senderBalanceAfter,
          providerResponse: safeJson(providerTransfer),
          counterpartyName: recipient.accountName
        }
      });

      if (recipientAccount) {
        const recipientBalanceAfter = recipientAccount.currentBalanceInKobo + amountInKobo;

        await transactionClient.account.update({
          where: { id: recipientAccount.id },
          data: {
            currentBalanceInKobo: recipientBalanceAfter
          }
        });

        await transactionClient.transaction.create({
          data: {
            accountId: recipientAccount.id,
            reference: sharedReference,
            providerReference: providerTransfer.providerReference,
            type: "TRANSFER",
            direction: "CREDIT",
            amountInKobo,
            balanceAfterInKobo: recipientBalanceAfter,
            status: "SUCCESS",
            narration: input.narration,
            counterpartyAccountNo: input.fromAccountNumber,
            counterpartyName: `${sourceAccount.customer.firstName} ${sourceAccount.customer.lastName}`,
            providerResponse: safeJson(providerTransfer)
          }
        });
      }
    });

    return {
      message: "Transfer completed successfully.",
      transfer: {
        reference: sharedReference,
        providerReference: providerTransfer.providerReference,
        status: "SUCCESS",
        amount: input.amount,
        amountInKobo,
        fromAccountNumber: input.fromAccountNumber,
        toAccountNumber: input.toAccountNumber,
        recipientName: recipient.accountName,
        senderBalance: koboToNaira(senderBalanceAfter),
        senderBalanceInKobo: senderBalanceAfter
      }
    };
  } catch (error) {
    await prisma.transaction.update({
      where: { id: pendingTransaction.id },
      data: {
        status: "FAILED",
        providerResponse: safeJson(error)
      }
    });

    throw error;
  }
}

