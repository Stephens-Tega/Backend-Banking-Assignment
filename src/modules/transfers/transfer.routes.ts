import { Router } from "express";

import { authenticate } from "../../shared/middleware/authenticate";
import { validateBody, validateParams } from "../../shared/middleware/validate";
import { nameEnquiry, performTransfer } from "./transfer.service";
import { nameEnquirySchema, transferSchema } from "./transfer.schemas";

export const transferRouter = Router();

transferRouter.use(authenticate);

transferRouter.get("/name-enquiry/:accountNumber", validateParams(nameEnquirySchema), async (request, response) => {
  const result = await nameEnquiry(String(request.params.accountNumber));
  response.json(result);
});

transferRouter.post("/", validateBody(transferSchema), async (request, response) => {
  const result = await performTransfer(request.auth!.customerId, request.body);
  response.status(201).json(result);
});
