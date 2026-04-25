import { z } from "zod";

export const transferSchema = z.object({
  fromAccountNumber: z.string().regex(/^\d{10}$/),
  toAccountNumber: z.string().regex(/^\d{10}$/),
  amount: z.number().positive(),
  narration: z.string().trim().max(120).optional()
});

export const nameEnquirySchema = z.object({
  accountNumber: z.string().regex(/^\d{10}$/)
});

export type TransferInput = z.infer<typeof transferSchema>;

