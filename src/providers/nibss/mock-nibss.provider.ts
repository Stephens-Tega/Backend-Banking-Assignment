import { KycType } from "@prisma/client";

import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import {
  FintechOnboardPayload,
  InsertKycPayload,
  NibssProvider,
  ProviderAccountCreationPayload,
  ProviderAccountResult,
  ProviderNameEnquiryResult,
  ProviderTransactionResult,
  ProviderTransferPayload,
  ProviderTransferResult,
  ValidateKycPayload
} from "./nibss.types";

type MockKycRecord = {
  firstName: string;
  lastName: string;
  dob: string;
  phone: string;
  accountNumber?: string;
};

type MockProviderTransaction = ProviderTransactionResult & {
  narration?: string;
};

export class MockNibssProvider implements NibssProvider {
  private readonly bvnRecords = new Map<string, MockKycRecord>();
  private readonly ninRecords = new Map<string, MockKycRecord>();
  private readonly accounts = new Map<string, ProviderAccountResult>();
  private readonly transactions = new Map<string, MockProviderTransaction>();
  private accountSeed = 1000000000;

  async onboardFintech(payload: FintechOnboardPayload) {
    return {
      message: `Mock fintech onboarding accepted for ${payload.name}.`,
      email: payload.email
    };
  }

  async generateToken() {
    return "mock-nibss-token";
  }

  async insertKyc(payload: InsertKycPayload) {
    const store = this.getStore(payload.kycType);
    store.set(payload.kycId, {
      firstName: payload.firstName,
      lastName: payload.lastName,
      dob: payload.dob,
      phone: payload.phone
    });

    return {
      message: `${payload.kycType} inserted successfully.`,
      identifier: payload.kycId
    };
  }

  async validateKyc(payload: ValidateKycPayload) {
    if (payload.kycId.startsWith("000")) {
      throw new AppError(400, `Mock ${payload.kycType} validation failed for the supplied identifier.`);
    }

    const store = this.getStore(payload.kycType);
    const record = store.get(payload.kycId);

    if (!record) {
      throw new AppError(404, `${payload.kycType} record was not found in the mock provider.`);
    }

    return {
      message: `${payload.kycType} verified successfully.`,
      data: record
    };
  }

  async createAccount(payload: ProviderAccountCreationPayload) {
    const store = this.getStore(payload.kycType);
    const record = store.get(payload.kycId);

    if (!record) {
      throw new AppError(400, "KYC must be inserted and validated before account creation.");
    }

    if (record.dob !== payload.dob) {
      throw new AppError(400, "DOB does not match the mock provider record.");
    }

    if (record.accountNumber) {
      throw new AppError(409, "An account already exists for this KYC record in the mock provider.");
    }

    this.accountSeed += 1;
    const accountNumber = String(this.accountSeed);
    const accountName = `${record.firstName} ${record.lastName}`;

    record.accountNumber = accountNumber;

    const providerAccount = {
      accountNumber,
      accountName,
      balanceInKobo: 1_500_000
    };

    this.accounts.set(accountNumber, providerAccount);

    return providerAccount;
  }

  async getAccountName(accountNumber: string): Promise<ProviderNameEnquiryResult> {
    const localAccount = this.accounts.get(accountNumber);

    if (localAccount) {
      return {
        accountNumber,
        accountName: localAccount.accountName,
        bankName: env.NIBSS_FINTECH_NAME
      };
    }

    if (/^\d{10}$/.test(accountNumber)) {
      return {
        accountNumber,
        accountName: "External Demo User",
        bankName: "Partner Demo Bank"
      };
    }

    throw new AppError(404, "The recipient account could not be found.");
  }

  async transfer(payload: ProviderTransferPayload): Promise<ProviderTransferResult> {
    const source = this.accounts.get(payload.fromAccountNumber);

    if (!source) {
      throw new AppError(404, "Source account does not exist in the mock provider.");
    }

    if (source.balanceInKobo < payload.amountInKobo) {
      throw new AppError(400, "Insufficient provider balance for this transfer.");
    }

    const recipient = await this.getAccountName(payload.toAccountNumber);

    source.balanceInKobo -= payload.amountInKobo;
    const localDestination = this.accounts.get(payload.toAccountNumber);

    if (localDestination) {
      localDestination.balanceInKobo += payload.amountInKobo;
      this.accounts.set(payload.toAccountNumber, localDestination);
    }

    this.accounts.set(payload.fromAccountNumber, source);

    const reference = `MOCK-${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
    const transaction: MockProviderTransaction = {
      reference,
      providerReference: reference,
      status: "SUCCESS",
      amountInKobo: payload.amountInKobo,
      fromAccountNumber: payload.fromAccountNumber,
      toAccountNumber: payload.toAccountNumber,
      narration: payload.narration
    };

    this.transactions.set(reference, transaction);

    return {
      reference,
      providerReference: reference,
      status: "SUCCESS",
      amountInKobo: payload.amountInKobo
    };
  }

  async getTransaction(reference: string): Promise<ProviderTransactionResult> {
    const transaction = this.transactions.get(reference);

    if (!transaction) {
      throw new AppError(404, "Transaction reference was not found in the mock provider.");
    }

    return transaction;
  }

  async getBalance(accountNumber: string) {
    const account = this.accounts.get(accountNumber);

    if (!account) {
      throw new AppError(404, "Account balance could not be found in the mock provider.");
    }

    return account.balanceInKobo;
  }

  async getAccounts() {
    return [...this.accounts.values()];
  }

  reset() {
    this.bvnRecords.clear();
    this.ninRecords.clear();
    this.accounts.clear();
    this.transactions.clear();
    this.accountSeed = 1000000000;
  }

  private getStore(kycType: KycType) {
    return kycType === "BVN" ? this.bvnRecords : this.ninRecords;
  }
}

