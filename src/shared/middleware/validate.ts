import { NextFunction, Request, Response } from "express";
import { ZodTypeAny } from "zod";

export function validateBody(schema: ZodTypeAny) {
  return (request: Request, _response: Response, next: NextFunction) => {
    request.body = schema.parse(request.body);
    next();
  };
}

export function validateParams(schema: ZodTypeAny) {
  return (request: Request, _response: Response, next: NextFunction) => {
    request.params = schema.parse(request.params);
    next();
  };
}

