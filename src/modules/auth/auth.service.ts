import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { comparePassword } from "../../shared/utils/password";
import { signToken } from "../../shared/utils/jwt";
import { LoginInput } from "./auth.schemas";

export async function loginCustomer(input: LoginInput) {
  const customer = await prisma.customer.findUnique({
    where: { email: input.email },
    include: { account: true }
  });

  if (!customer) {
    throw new AppError(401, "Invalid email or password.");
  }

  const isPasswordValid = await comparePassword(input.password, customer.passwordHash);

  if (!isPasswordValid) {
    throw new AppError(401, "Invalid email or password.");
  }

  const token = signToken({
    customerId: customer.id,
    email: customer.email
  });

  return {
    message: "Login successful.",
    token,
    customer: {
      id: customer.id,
      firstName: customer.firstName,
      lastName: customer.lastName,
      email: customer.email,
      verificationStatus: customer.verificationStatus,
      hasAccount: Boolean(customer.account)
    }
  };
}

