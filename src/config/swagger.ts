export const swaggerDocument = {
  openapi: "3.0.0",
  info: {
    title: "Digital Banking Backend Assignment API",
    version: "1.0.0",
    description: "Submission-ready backend for customer onboarding, accounts, transfers, and transaction history."
  },
  servers: [
    {
      url: "http://localhost:3000",
      description: "Local development server"
    }
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT"
      }
    },
    schemas: {
      CustomerOnboardRequest: {
        type: "object",
        required: ["firstName", "lastName", "email", "phone", "dob", "password", "kycType", "kycId"],
        properties: {
          firstName: { type: "string", example: "Ada" },
          lastName: { type: "string", example: "Lovelace" },
          email: { type: "string", format: "email", example: "ada@example.com" },
          phone: { type: "string", example: "08012345678" },
          dob: { type: "string", format: "date", example: "1990-01-01" },
          password: { type: "string", example: "password123" },
          kycType: { type: "string", enum: ["BVN", "NIN"] },
          kycId: { type: "string", example: "12345678901" }
        }
      },
      LoginRequest: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string" }
        }
      },
      TransferRequest: {
        type: "object",
        required: ["fromAccountNumber", "toAccountNumber", "amount"],
        properties: {
          fromAccountNumber: { type: "string", example: "1000000001" },
          toAccountNumber: { type: "string", example: "1000000002" },
          amount: { type: "number", example: 2500 },
          narration: { type: "string", example: "Assignment demo transfer" }
        }
      }
    }
  },
  paths: {
    "/health": {
      get: {
        summary: "Health check",
        responses: {
          "200": {
            description: "Service is healthy"
          }
        }
      }
    },
    "/api/customers/onboard": {
      post: {
        summary: "Onboard a verified customer",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CustomerOnboardRequest" }
            }
          }
        },
        responses: {
          "201": { description: "Customer onboarded successfully" }
        }
      }
    },
    "/api/auth/login": {
      post: {
        summary: "Authenticate a customer and return JWT",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/LoginRequest" }
            }
          }
        },
        responses: {
          "200": { description: "Login successful" }
        }
      }
    },
    "/api/accounts": {
      post: {
        summary: "Create exactly one account for the authenticated customer",
        security: [{ bearerAuth: [] }],
        responses: {
          "201": { description: "Account created successfully" }
        }
      }
    },
    "/api/accounts/me": {
      get: {
        summary: "Get the authenticated customer's account",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Account summary returned" }
        }
      }
    },
    "/api/accounts/{accountNumber}/balance": {
      get: {
        summary: "Get balance for an owned account",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "accountNumber",
            required: true,
            schema: { type: "string" }
          }
        ],
        responses: {
          "200": { description: "Balance returned" }
        }
      }
    },
    "/api/transfers/name-enquiry/{accountNumber}": {
      get: {
        summary: "Resolve recipient name before transfer",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "accountNumber",
            required: true,
            schema: { type: "string" }
          }
        ],
        responses: {
          "200": { description: "Recipient details returned" }
        }
      }
    },
    "/api/transfers": {
      post: {
        summary: "Perform an intra-bank or inter-bank transfer",
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/TransferRequest" }
            }
          }
        },
        responses: {
          "201": { description: "Transfer completed successfully" }
        }
      }
    },
    "/api/transactions/me": {
      get: {
        summary: "List the authenticated customer's transaction history",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": { description: "Transaction history returned" }
        }
      }
    },
    "/api/transactions/{reference}": {
      get: {
        summary: "Check transaction status by reference",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            in: "path",
            name: "reference",
            required: true,
            schema: { type: "string" }
          }
        ],
        responses: {
          "200": { description: "Transaction status returned" }
        }
      }
    }
  }
};

