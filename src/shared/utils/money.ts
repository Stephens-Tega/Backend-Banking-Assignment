import { AppError } from "../errors/app-error";

export const OPENING_BALANCE_IN_KOBO = 1_500_000;

export function nairaToKobo(amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError(400, "Amount must be a positive number.");
  }

  const inKobo = Math.round(amount * 100);

  if (inKobo <= 0) {
    throw new AppError(400, "Amount must be greater than zero.");
  }

  return inKobo;
}

export function koboToNaira(amountInKobo: number) {
  return Number((amountInKobo / 100).toFixed(2));
}

