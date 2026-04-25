import express from "express";
import pinoHttp from "pino-http";
import swaggerUi from "swagger-ui-express";

import { swaggerDocument } from "./config/swagger";
import { logger } from "./lib/logger";
import { authRouter } from "./modules/auth/auth.routes";
import { accountRouter } from "./modules/accounts/account.routes";
import { customerRouter } from "./modules/customers/customer.routes";
import { healthRouter } from "./modules/health/health.routes";
import { transactionRouter } from "./modules/transactions/transaction.routes";
import { transferRouter } from "./modules/transfers/transfer.routes";
import { errorHandler } from "./shared/errors/error-handler";
import { notFoundHandler } from "./shared/middleware/not-found";

export const app = express();

app.use(express.json());
app.use(
  pinoHttp({
    logger
  })
);

app.use("/health", healthRouter);
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.use("/api/auth", authRouter);
app.use("/api/customers", customerRouter);
app.use("/api/accounts", accountRouter);
app.use("/api/transfers", transferRouter);
app.use("/api/transactions", transactionRouter);

app.use(notFoundHandler);
app.use(errorHandler);

