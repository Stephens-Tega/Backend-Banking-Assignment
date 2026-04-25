import { Router } from "express";

import { validateBody } from "../../shared/middleware/validate";
import { loginSchema } from "./auth.schemas";
import { loginCustomer } from "./auth.service";

export const authRouter = Router();

authRouter.post("/login", validateBody(loginSchema), async (request, response) => {
  const result = await loginCustomer(request.body);
  response.json(result);
});

