import { Router } from "express";
import { z } from "zod";

import { authenticate } from "../../shared/middleware/authenticate";
import { validateParams } from "../../shared/middleware/validate";
import { getMyTransactions, getTransactionStatus } from "./transaction.service";

const referenceSchema = z.object({
  reference: z.string().min(4)
});

export const transactionRouter = Router();

transactionRouter.use(authenticate);

transactionRouter.get("/me", async (request, response) => {
  const result = await getMyTransactions(request.auth!.customerId);
  response.json(result);
});

transactionRouter.get("/:reference", validateParams(referenceSchema), async (request, response) => {
  const result = await getTransactionStatus(request.auth!.customerId, String(request.params.reference));
  response.json(result);
});
