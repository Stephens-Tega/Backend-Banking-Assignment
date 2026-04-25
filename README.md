# Digital Banking Backend Assignment

Submission-ready backend for the backend engineering digital banking assignment, built with `Express + TypeScript`, `Prisma + SQLite`, and `JWT` authentication.

## What This Covers

- Customer onboarding with fake `BVN` or `NIN`
- Local KYC audit trail for insert and validate attempts
- JWT customer login
- One account per customer
- Required opening balance of `NGN 15,000`
- Name enquiry before transfer
- Intra-bank and inter-bank transfers
- Account balance checks
- Transaction status checks
- Customer-scoped transaction history and privacy enforcement
- Swagger docs and Postman collection
- Mock-ready NibssByPhoenix adapter with a live-mode path for real credentials later

## Stack

- `Express 5`
- `TypeScript`
- `Prisma`
- `SQLite`
- `JWT`
- `Vitest + Supertest`

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Copy the environment file:

```bash
copy .env.example .env
```

3. Generate Prisma client and initialise the SQLite schema:

```bash
npm run prisma:generate
npm run db:init
```

4. Start the API:

```bash
npm run dev
```

5. Open Swagger:

`http://localhost:3000/api/docs`

## Environment Variables

Use `.env.example` as the template.

- `DATABASE_URL`: SQLite file path
- `JWT_SECRET`: JWT signing secret
- `JWT_EXPIRES_IN`: token lifetime
- `NIBSS_PROVIDER_MODE`: `mock` or `live`
- `NIBSS_BASE_URL`: NibssByPhoenix base URL
- `NIBSS_API_KEY`: live API key when available
- `NIBSS_API_SECRET`: live API secret when available
- `NIBSS_FINTECH_NAME`: bank/company name for fintech onboarding
- `NIBSS_FINTECH_EMAIL`: email used to request credentials

## Mock Provider Notes

Default mode is `mock`, so the app works without real credentials.

- Any valid 11-digit `BVN` or `NIN` can be inserted and validated.
- If the KYC id starts with `000`, mock validation fails on purpose so you can test error handling.
- Created accounts are seeded with `NGN 15,000`.
- Any unknown 10-digit destination account number is treated as an external bank account for inter-bank transfer testing.

## Live Provider Path

When you receive the real NibssByPhoenix credentials by email:

1. Set `NIBSS_PROVIDER_MODE=live`
2. Fill in `NIBSS_API_KEY` and `NIBSS_API_SECRET`
3. Keep `NIBSS_FINTECH_NAME` and `NIBSS_FINTECH_EMAIL` aligned with the onboarding request

You can request the fintech onboarding email flow with:

```bash
npm run fintech:onboard
```

## Demo Flow

Run the seeded demo script:

```bash
npm run demo
```

It will:

- reset the local database
- create two customers
- create one account for each
- perform a transfer between them

## API Flow To Demonstrate

Use this exact order during demo/submission:

1. `POST /api/customers/onboard`
2. `POST /api/auth/login`
3. `POST /api/accounts`
4. `GET /api/accounts/me`
5. `GET /api/transfers/name-enquiry/:accountNumber`
6. `POST /api/transfers`
7. `GET /api/accounts/:accountNumber/balance`
8. `GET /api/transactions/:reference`
9. `GET /api/transactions/me`

## Tests

Run:

```bash
npm test
```

The test suite covers:

- BVN and NIN onboarding success
- KYC validation failure handling
- one-account-per-customer enforcement
- `NGN 15,000` opening balance
- name enquiry
- intra-bank transfer
- inter-bank transfer
- privacy and ownership checks
- invalid login and malformed payload handling

## Submission Assets

- Swagger docs: `/api/docs`
- Postman collection: [docs/postman_collection.json](C:/Users/USER/Backend%20Banking%20Assignment/docs/postman_collection.json)
- Tests: [tests/api.test.ts](C:/Users/USER/Backend%20Banking%20Assignment/tests/api.test.ts)

Assignment deadline noted in the brief: **April 30, 2026**.
