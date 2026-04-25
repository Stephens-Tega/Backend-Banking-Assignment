import { NextFunction, Request, Response } from "express";

import { prisma } from "../../lib/prisma";
import { verifyToken } from "../utils/jwt";
import { AppError } from "../errors/app-error";

export async function authenticate(request: Request, _response: Response, next: NextFunction) {
  const authorizationHeader = request.headers.authorization;

  if (!authorizationHeader?.startsWith("Bearer ")) {
    return next(new AppError(401, "Authentication required."));
  }

  const token = authorizationHeader.replace("Bearer ", "").trim();

  try {
    const payload = verifyToken(token);
    const customer = await prisma.customer.findUnique({
      where: { id: payload.customerId }
    });

    if (!customer) {
      return next(new AppError(401, "Authenticated customer no longer exists."));
    }

    request.auth = payload;
    return next();
  } catch (error) {
    return next(new AppError(401, "Invalid or expired authentication token.", error));
  }
}

