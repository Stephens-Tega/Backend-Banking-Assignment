import { KycOperation, KycType, VerificationStatus } from "@prisma/client";

import { prisma } from "../../lib/prisma";
import { nibssProvider } from "../../providers/nibss/nibss.provider";
import { AppError } from "../../shared/errors/app-error";
import { hashPassword } from "../../shared/utils/password";
import { safeJson } from "../../shared/utils/serialization";
import { CustomerOnboardInput } from "./customer.schemas";

export async function onboardCustomer(input: CustomerOnboardInput) {
  const existingCustomer = await prisma.customer.findFirst({
    where: {
      OR: [{ email: input.email }, { kycType: input.kycType, kycId: input.kycId }]
    }
  });

  if (existingCustomer) {
    throw new AppError(409, "A customer with this email or KYC identity already exists.");
  }

  const insertPayload = {
    kycType: input.kycType as KycType,
    kycId: input.kycId,
    firstName: input.firstName,
    lastName: input.lastName,
    dob: input.dob,
    phone: input.phone
  };

  try {
    const insertResponse = await nibssProvider.insertKyc(insertPayload);
    await createKycAudit({
      email: input.email,
      kycType: input.kycType as KycType,
      kycId: input.kycId,
      operation: "INSERT",
      success: true,
      requestPayload: insertPayload,
      responsePayload: insertResponse
    });
  } catch (error) {
    await createKycAudit({
      email: input.email,
      kycType: input.kycType as KycType,
      kycId: input.kycId,
      operation: "INSERT",
      success: false,
      requestPayload: insertPayload,
      responsePayload: error
    });

    throw error;
  }

  const validationPayload = {
    kycType: input.kycType as KycType,
    kycId: input.kycId
  };

  try {
    const validationResponse = await nibssProvider.validateKyc(validationPayload);
    await createKycAudit({
      email: input.email,
      kycType: input.kycType as KycType,
      kycId: input.kycId,
      operation: "VALIDATE",
      success: true,
      requestPayload: validationPayload,
      responsePayload: validationResponse
    });
  } catch (error) {
    await createKycAudit({
      email: input.email,
      kycType: input.kycType as KycType,
      kycId: input.kycId,
      operation: "VALIDATE",
      success: false,
      requestPayload: validationPayload,
      responsePayload: error
    });

    throw error;
  }

  const passwordHash = await hashPassword(input.password);

  const customer = await prisma.customer.create({
    data: {
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone,
      dob: new Date(input.dob),
      passwordHash,
      kycType: input.kycType as KycType,
      kycId: input.kycId,
      verificationStatus: VerificationStatus.VERIFIED,
      verifiedAt: new Date()
    }
  });

  await prisma.kycAudit.updateMany({
    where: {
      customerId: null,
      email: input.email,
      kycType: input.kycType as KycType,
      kycId: input.kycId
    },
    data: {
      customerId: customer.id
    }
  });

  return {
    message: "Customer onboarded successfully.",
    customer: {
      id: customer.id,
      firstName: customer.firstName,
      lastName: customer.lastName,
      email: customer.email,
      phone: customer.phone,
      dob: customer.dob.toISOString().slice(0, 10),
      kycType: customer.kycType,
      kycId: customer.kycId,
      verificationStatus: customer.verificationStatus,
      verifiedAt: customer.verifiedAt?.toISOString()
    }
  };
}

async function createKycAudit(input: {
  email: string;
  kycType: KycType;
  kycId: string;
  operation: KycOperation | "INSERT" | "VALIDATE";
  success: boolean;
  requestPayload?: unknown;
  responsePayload?: unknown;
}) {
  await prisma.kycAudit.create({
    data: {
      email: input.email,
      kycType: input.kycType,
      kycId: input.kycId,
      operation: input.operation as KycOperation,
      success: input.success,
      requestPayload: safeJson(input.requestPayload),
      responsePayload: safeJson(input.responsePayload)
    }
  });
}

