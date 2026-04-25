import { Router } from "express";

import { validateBody } from "../../shared/middleware/validate";
import { onboardCustomer } from "./customer.service";
import { customerOnboardSchema } from "./customer.schemas";

export const customerRouter = Router();

customerRouter.post("/onboard", validateBody(customerOnboardSchema), async (request, response) => {
  const result = await onboardCustomer(request.body);
  response.status(201).json(result);
});

