import { Router } from "express";

export const healthRouter = Router();

healthRouter.get("/", (_request, response) => {
  response.json({
    message: "Backend banking assignment API is running."
  });
});
