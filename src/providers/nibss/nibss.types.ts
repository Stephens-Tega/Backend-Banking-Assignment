import { KycType } from "@prisma/client";

export type InsertKycPayload = {
  kycType: KycType;
  kycId: string;
  firstName: string;
  lastName: string;
  dob: string;
  phone: string;
};

export type ValidateKycPayload = {
  kycType: KycType;
  kycId: string;
};

export type ProviderAccountCreationPayload = {
  kycType: KycType;
  kycId: string;
  dob: string;
};

export type ProviderAccountResult = {
  accountNumber: string;
  accountName: string;
  balanceInKobo: number;
};

export type ProviderNameEnquiryResult = {
  accountNumber: string;
  accountName: string;
  bankName: string;
};

export type ProviderTransferPayload = {
  fromAccountNumber: string;
  toAccountNumber: string;
  amountInKobo: number;
  narration?: string;
};

export type ProviderTransferResult = {
  reference: string;
  providerReference: string;
  status: "SUCCESS" | "FAILED";
  amountInKobo: number;
};

export type ProviderTransactionResult = {
  reference: string;
  providerReference: string;
  status: "PENDING" | "SUCCESS" | "FAILED";
  amountInKobo: number;
  fromAccountNumber: string;
  toAccountNumber: string;
};

export type FintechOnboardPayload = {
  email: string;
  name: string;
};

export interface NibssProvider {
  onboardFintech(payload: FintechOnboardPayload): Promise<unknown>;
  generateToken(): Promise<string>;
  insertKyc(payload: InsertKycPayload): Promise<unknown>;
  validateKyc(payload: ValidateKycPayload): Promise<unknown>;
  createAccount(payload: ProviderAccountCreationPayload): Promise<ProviderAccountResult>;
  getAccountName(accountNumber: string): Promise<ProviderNameEnquiryResult>;
  transfer(payload: ProviderTransferPayload): Promise<ProviderTransferResult>;
  getTransaction(reference: string): Promise<ProviderTransactionResult>;
  getBalance(accountNumber: string): Promise<number>;
  getAccounts(): Promise<ProviderAccountResult[]>;
  reset?(): void;
}

