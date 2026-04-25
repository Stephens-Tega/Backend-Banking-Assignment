import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from "axios";
import { KycType } from "@prisma/client";

import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import { koboToNaira } from "../../shared/utils/money";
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

export class LiveNibssProvider implements NibssProvider {
  private readonly httpClient: AxiosInstance;
  private accessToken: string | null = null;

  constructor() {
    this.httpClient = axios.create({
      baseURL: env.NIBSS_BASE_URL,
      timeout: 30_000,
      headers: {
        "Content-Type": "application/json"
      }
    });
  }

  async onboardFintech(payload: FintechOnboardPayload) {
    return this.request({
      method: "POST",
      url: "/api/fintech/onboard",
      data: payload
    });
  }

  async generateToken() {
    if (this.accessToken) {
      return this.accessToken;
    }

    if (!env.NIBSS_API_KEY || !env.NIBSS_API_SECRET) {
      throw new AppError(
        500,
        "NibssByPhoenix live mode requires NIBSS_API_KEY and NIBSS_API_SECRET in the environment."
      );
    }

    const response = await this.request<{
      token?: string;
      accessToken?: string;
      data?: { token?: string; accessToken?: string };
    }>({
      method: "POST",
      url: "/api/auth/token",
      data: {
        apiKey: env.NIBSS_API_KEY,
        apiSecret: env.NIBSS_API_SECRET
      }
    });

    const token =
      response.token ??
      response.accessToken ??
      response.data?.token ??
      response.data?.accessToken;

    if (!token) {
      throw new AppError(502, "Live token generation succeeded but no token was returned by NibssByPhoenix.");
    }

    this.accessToken = token;
    return token;
  }

  async insertKyc(payload: InsertKycPayload) {
    return this.request({
      method: "POST",
      url: payload.kycType === "BVN" ? "/api/insertBvn" : "/api/insertNin",
      data:
        payload.kycType === "BVN"
          ? {
              bvn: payload.kycId,
              firstName: payload.firstName,
              lastName: payload.lastName,
              dob: payload.dob,
              phone: payload.phone
            }
          : {
              nin: payload.kycId,
              firstName: payload.firstName,
              lastName: payload.lastName,
              dob: payload.dob
            }
    });
  }

  async validateKyc(payload: ValidateKycPayload) {
    return this.request({
      method: "POST",
      url: payload.kycType === "BVN" ? "/api/validateBvn" : "/api/validateNin",
      data: payload.kycType === "BVN" ? { bvn: payload.kycId } : { nin: payload.kycId }
    });
  }

  async createAccount(payload: ProviderAccountCreationPayload): Promise<ProviderAccountResult> {
    const response = await this.request<any>(
      {
        method: "POST",
        url: "/api/account/create",
        data: {
          kycType: payload.kycType,
          kycID: payload.kycId,
          dob: payload.dob
        }
      },
      true
    );

    const data = response.data ?? response;
    const accountNumber =
      data.accountNumber ??
      data.accountNo ??
      data.account_number ??
      data?.account?.accountNumber ??
      data?.data?.accountNumber;

    if (!accountNumber) {
      throw new AppError(502, "NibssByPhoenix did not return an account number after account creation.");
    }

    return {
      accountNumber: String(accountNumber),
      accountName:
        data.accountName ??
        data.name ??
        data?.account?.accountName ??
        data?.data?.accountName ??
        "NibssByPhoenix Account",
      balanceInKobo: this.normaliseBalanceToKobo(
        data.balance ?? data.amount ?? data?.data?.balance ?? data?.account?.balance ?? 0
      )
    };
  }

  async getAccountName(accountNumber: string): Promise<ProviderNameEnquiryResult> {
    const response = await this.request<any>(
      {
        method: "GET",
        url: `/api/account/name-enquiry/${accountNumber}`
      },
      true
    );

    const data = response.data ?? response;

    return {
      accountNumber,
      accountName:
        data.accountName ?? data.name ?? data.account_name ?? data?.data?.accountName ?? "Unknown Recipient",
      bankName: data.bankName ?? data.bank ?? data?.data?.bankName ?? "NibssByPhoenix"
    };
  }

  async transfer(payload: ProviderTransferPayload): Promise<ProviderTransferResult> {
    const response = await this.request<any>(
      {
        method: "POST",
        url: "/api/transfer",
        data: {
          from: payload.fromAccountNumber,
          to: payload.toAccountNumber,
          amount: koboToNaira(payload.amountInKobo)
        }
      },
      true
    );

    const data = response.data ?? response;
    const reference =
      data.reference ??
      data.ref ??
      data.transactionReference ??
      data?.data?.reference ??
      data?.data?.ref ??
      `LIVE-${Date.now()}`;

    return {
      reference,
      providerReference: data.providerReference ?? reference,
      status: "SUCCESS",
      amountInKobo: payload.amountInKobo
    };
  }

  async getTransaction(reference: string): Promise<ProviderTransactionResult> {
    const response = await this.request<any>(
      {
        method: "GET",
        url: `/api/transaction/${reference}`
      },
      true
    );

    const data = response.data ?? response;

    return {
      reference,
      providerReference: data.providerReference ?? data.reference ?? reference,
      status: (data.status ?? data.transactionStatus ?? "SUCCESS") as ProviderTransactionResult["status"],
      amountInKobo: this.normaliseBalanceToKobo(data.amount ?? data?.data?.amount ?? 0),
      fromAccountNumber: String(data.from ?? data?.data?.from ?? ""),
      toAccountNumber: String(data.to ?? data?.data?.to ?? "")
    };
  }

  async getBalance(accountNumber: string) {
    const response = await this.request<any>(
      {
        method: "GET",
        url: `/api/account/balance/${accountNumber}`
      },
      true
    );

    const data = response.data ?? response;
    return this.normaliseBalanceToKobo(data.balance ?? data.amount ?? data?.data?.balance ?? 0);
  }

  async getAccounts(): Promise<ProviderAccountResult[]> {
    const response = await this.request<any>(
      {
        method: "GET",
        url: "/api/accounts"
      },
      true
    );

    const data = Array.isArray(response?.data) ? response.data : Array.isArray(response) ? response : [];

    return data.map((account: any) => ({
      accountNumber: String(account.accountNumber ?? account.accountNo ?? ""),
      accountName: account.accountName ?? account.name ?? "NibssByPhoenix Account",
      balanceInKobo: this.normaliseBalanceToKobo(account.balance ?? 0)
    }));
  }

  private async request<T>(config: AxiosRequestConfig, requiresAuth = false): Promise<T> {
    try {
      const headers = { ...(config.headers ?? {}) };

      if (requiresAuth) {
        headers.Authorization = `Bearer ${await this.generateToken()}`;
      }

      const response = await this.httpClient.request<T>({
        ...config,
        headers
      });

      return response.data;
    } catch (error) {
      if (error instanceof AxiosError) {
        throw new AppError(
          error.response?.status ?? 502,
          error.response?.data?.message ??
            error.message ??
            "NibssByPhoenix request failed.",
          error.response?.data
        );
      }

      throw error;
    }
  }

  private normaliseBalanceToKobo(amount: unknown) {
    if (typeof amount === "number") {
      return Math.round(amount * 100);
    }

    if (typeof amount === "string" && amount.trim() !== "") {
      return Math.round(Number(amount) * 100);
    }

    return 0;
  }
}

