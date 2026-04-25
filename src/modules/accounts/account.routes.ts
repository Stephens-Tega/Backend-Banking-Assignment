import { Router } from "express";
import { z } from "zod";

import { authenticate } from "../../shared/middleware/authenticate";
import { validateParams } from "../../shared/middleware/validate";
import { createCustomerAccount, getOwnAccount, getOwnedAccountBalance } from "./account.service";

const accountNumberSchema = z.object({
  accountNumber: z.string().regex(/^\d{10}$/)
});

export const accountRouter = Router();

accountRouter.use(authenticate);

accountRouter.post("/", async (request, response) => {
  const result = await createCustomerAccount(request.auth!.customerId);
  response.status(201).json(result);
});

accountRouter.get("/me", async (request, response) => {
  const result = await getOwnAccount(request.auth!.customerId);
  response.json(result);
});

accountRouter.get("/:accountNumber/balance", validateParams(accountNumberSchema), async (request, response) => {
  const result = await getOwnedAccountBalance(request.auth!.customerId, String(request.params.accountNumber));
  response.json(result);
});
