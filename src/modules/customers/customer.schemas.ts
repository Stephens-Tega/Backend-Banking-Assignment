import { z } from "zod";

export const customerOnboardSchema = z.object({
  firstName: z.string().trim().min(2),
  lastName: z.string().trim().min(2),
  email: z.string().email(),
  phone: z.string().trim().min(10).max(15),
  dob: z.string().date(),
  password: z.string().min(8),
  kycType: z.enum(["BVN", "NIN"]),
  kycId: z.string().regex(/^\d{11}$/, "KYC identifier must be exactly 11 digits.")
});

export type CustomerOnboardInput = z.infer<typeof customerOnboardSchema>;

