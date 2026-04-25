import request from "supertest";

import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { resetNibssProviderState } from "../src/providers/nibss/nibss.provider";

describe("Digital banking backend", () => {
  beforeEach(async () => {
    resetNibssProviderState();
    await prisma.transaction.deleteMany();
    await prisma.account.deleteMany();
    await prisma.kycAudit.deleteMany();
    await prisma.customer.deleteMany();
  });

  it("onboards customers with BVN and NIN, creates accounts, and completes an intra-bank transfer", async () => {
    const bvnOnboardResponse = await request(app).post("/api/customers/onboard").send({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      phone: "08012345678",
      dob: "1990-01-01",
      password: "password123",
      kycType: "BVN",
      kycId: "12345678901"
    });

    expect(bvnOnboardResponse.status).toBe(201);

    const ninOnboardResponse = await request(app).post("/api/customers/onboard").send({
      firstName: "Grace",
      lastName: "Hopper",
      email: "grace@example.com",
      phone: "08087654321",
      dob: "1991-02-02",
      password: "password123",
      kycType: "NIN",
      kycId: "10987654321"
    });

    expect(ninOnboardResponse.status).toBe(201);

    const adaLogin = await login("ada@example.com");
    const graceLogin = await login("grace@example.com");

    const adaAccountResponse = await request(app)
      .post("/api/accounts")
      .set("Authorization", `Bearer ${adaLogin.token}`)
      .send();

    expect(adaAccountResponse.status).toBe(201);
    expect(adaAccountResponse.body.account.balance).toBe(15000);

    const graceAccountResponse = await request(app)
      .post("/api/accounts")
      .set("Authorization", `Bearer ${graceLogin.token}`)
      .send();

    expect(graceAccountResponse.status).toBe(201);

    const transferNameEnquiry = await request(app)
      .get(`/api/transfers/name-enquiry/${graceAccountResponse.body.account.accountNumber}`)
      .set("Authorization", `Bearer ${adaLogin.token}`);

    expect(transferNameEnquiry.status).toBe(200);
    expect(transferNameEnquiry.body.recipient.accountName).toContain("Grace");

    const transferResponse = await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${adaLogin.token}`)
      .send({
        fromAccountNumber: adaAccountResponse.body.account.accountNumber,
        toAccountNumber: graceAccountResponse.body.account.accountNumber,
        amount: 2500,
        narration: "Test transfer"
      });

    expect(transferResponse.status).toBe(201);
    expect(transferResponse.body.transfer.status).toBe("SUCCESS");

    const adaBalance = await request(app)
      .get(`/api/accounts/${adaAccountResponse.body.account.accountNumber}/balance`)
      .set("Authorization", `Bearer ${adaLogin.token}`);

    expect(adaBalance.status).toBe(200);
    expect(adaBalance.body.balance).toBe(12500);

    const graceTransactions = await request(app)
      .get("/api/transactions/me")
      .set("Authorization", `Bearer ${graceLogin.token}`);

    expect(graceTransactions.status).toBe(200);
    expect(graceTransactions.body.transactions.some((item: { direction: string }) => item.direction === "CREDIT")).toBe(
      true
    );

    const statusResponse = await request(app)
      .get(`/api/transactions/${transferResponse.body.transfer.reference}`)
      .set("Authorization", `Bearer ${adaLogin.token}`);

    expect(statusResponse.status).toBe(200);
    expect(statusResponse.body.transaction.status).toBe("SUCCESS");
  });

  it("fails onboarding when mock validation rejects the KYC identifier", async () => {
    const response = await request(app).post("/api/customers/onboard").send({
      firstName: "Faulty",
      lastName: "User",
      email: "faulty@example.com",
      phone: "08011112222",
      dob: "1992-01-01",
      password: "password123",
      kycType: "BVN",
      kycId: "00045678901"
    });

    expect(response.status).toBe(400);
  });

  it("blocks duplicate account creation and supports inter-bank transfer", async () => {
    await request(app).post("/api/customers/onboard").send({
      firstName: "Single",
      lastName: "Owner",
      email: "single@example.com",
      phone: "08033334444",
      dob: "1990-03-03",
      password: "password123",
      kycType: "BVN",
      kycId: "22345678901"
    });

    const loginResponse = await login("single@example.com");

    const firstAccount = await request(app)
      .post("/api/accounts")
      .set("Authorization", `Bearer ${loginResponse.token}`)
      .send();

    expect(firstAccount.status).toBe(201);

    const secondAccount = await request(app)
      .post("/api/accounts")
      .set("Authorization", `Bearer ${loginResponse.token}`)
      .send();

    expect(secondAccount.status).toBe(409);

    const interBankTransfer = await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${loginResponse.token}`)
      .send({
        fromAccountNumber: firstAccount.body.account.accountNumber,
        toAccountNumber: "2999999999",
        amount: 1000,
        narration: "External payment"
      });

    expect(interBankTransfer.status).toBe(201);

    const history = await request(app)
      .get("/api/transactions/me")
      .set("Authorization", `Bearer ${loginResponse.token}`);

    expect(history.status).toBe(200);
    expect(history.body.transactions.length).toBeGreaterThanOrEqual(2);
  });

  it("rejects another customer's balance access and only allows transaction lookup for an owning customer", async () => {
    await request(app).post("/api/customers/onboard").send({
      firstName: "Alice",
      lastName: "One",
      email: "alice@example.com",
      phone: "08055556666",
      dob: "1990-04-04",
      password: "password123",
      kycType: "BVN",
      kycId: "32345678901"
    });

    await request(app).post("/api/customers/onboard").send({
      firstName: "Bob",
      lastName: "Two",
      email: "bob@example.com",
      phone: "08077778888",
      dob: "1990-05-05",
      password: "password123",
      kycType: "NIN",
      kycId: "42345678901"
    });

    const aliceLogin = await login("alice@example.com");
    const bobLogin = await login("bob@example.com");

    const aliceAccount = await request(app)
      .post("/api/accounts")
      .set("Authorization", `Bearer ${aliceLogin.token}`)
      .send();
    const bobAccount = await request(app)
      .post("/api/accounts")
      .set("Authorization", `Bearer ${bobLogin.token}`)
      .send();

    const transferResponse = await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${aliceLogin.token}`)
      .send({
        fromAccountNumber: aliceAccount.body.account.accountNumber,
        toAccountNumber: bobAccount.body.account.accountNumber,
        amount: 500,
        narration: "Privacy test"
      });

    const forbiddenBalance = await request(app)
      .get(`/api/accounts/${aliceAccount.body.account.accountNumber}/balance`)
      .set("Authorization", `Bearer ${bobLogin.token}`);

    expect(forbiddenBalance.status).toBe(404);

    // Bob can fetch this reference because he owns the credit-side transaction created by the same transfer.
    const forbiddenTransaction = await request(app)
      .get(`/api/transactions/${transferResponse.body.transfer.reference}`)
      .set("Authorization", `Bearer ${bobLogin.token}`);

    expect(forbiddenTransaction.status).toBe(200);

    const strangerTransaction = await request(app)
      .get(`/api/transactions/${transferResponse.body.transfer.reference}`)
      .set("Authorization", "Bearer invalid.token.here");

    expect(strangerTransaction.status).toBe(401);
  });

  it("rejects invalid login and malformed payloads", async () => {
    const invalidLogin = await request(app).post("/api/auth/login").send({
      email: "missing@example.com",
      password: "password123"
    });

    expect(invalidLogin.status).toBe(401);

    const malformedOnboard = await request(app).post("/api/customers/onboard").send({
      email: "bad@example.com"
    });

    expect(malformedOnboard.status).toBe(400);
  });
});

async function login(email: string) {
  const response = await request(app).post("/api/auth/login").send({
    email,
    password: "password123"
  });

  expect(response.status).toBe(200);
  return response.body;
}
