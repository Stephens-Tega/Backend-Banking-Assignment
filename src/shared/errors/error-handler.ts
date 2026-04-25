import { Prisma } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import { AppError } from "./app-error";

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      message: error.message,
      details: error.details
    });
  }

  if (error instanceof ZodError) {
    return res.status(400).json({
      message: "Validation failed.",
      details: error.flatten()
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "A unique record constraint was violated.",
        details: error.meta
      });
    }
  }

  logger.error({ err: error }, "Unhandled application error");

  return res.status(500).json({
    message: "An unexpected server error occurred.",
    details: env.NODE_ENV === "production" ? undefined : error
  });
}

