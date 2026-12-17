"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("./submit");

const now = Date.now();
const validSubmission = {
  formStartedAt: String(now - 5000),
  studentName: "Test Student",
  gender: "Female",
  dob: "2008-05-01",
  email: "parent@example.com",
  classSeeking: "1st PUC",
  stream: "Science – PCMC",
  coaching: ["JEE"],
  siblings: "No",
  transport: "Yes",
  language: "Kannada",
  fatherName: "Test Father",
  fatherMobile: "9876543210",
  motherName: "Test Mother",
  motherMobile: "9876543211",
  guardianMobile: "",
  address: "1 Test Street",
  declaration: "accepted",
  declarationDate: "2026-12-16",
  parentGuardianName: "Test Parent"
};

function responseStub() {
  return {
    statusCode: 0,
    headers: {},
    payload: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; }
  };
}

function request(body, extras = {}) {
  return {
    method: "POST",
    headers: { "content-type": "application/json", host: "localhost:3000", ...extras.headers },
    body,
    ...extras
  };
}

test("sends a validated enquiry to the fixed admissions address", async () => {
  const originalEnv = { ...process.env };
  process.env.SMTP_HOST = "smtp.example.test";
  process.env.SMTP_USER = "sender@example.test";
  process.env.SMTP_PASS = "test-password";
  const response = responseStub();
  let sentMessage;

  try {
    await handler(request(validSubmission), response, {
      nodemailer: {
        createTransport() {
          return {
            async sendMail(message) {
              sentMessage = message;
              return { accepted: ["admissionchristpu@gmail.com"] };
            }
          };
        }
      }
    });
  } finally {
    for (const name of ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS"]) {
      if (originalEnv[name] === undefined) delete process.env[name];
      else process.env[name] = originalEnv[name];
    }
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.payload, { success: true });
  assert.equal(sentMessage.to, "admissionchristpu@gmail.com");
  assert.match(sentMessage.subject, /Test Student/);
  assert.match(sentMessage.text, /Class to which admission is sought: 1st PUC/);
  assert.match(sentMessage.text, /Science – PCMC/);
});

test("rejects invalid mobile numbers and stream-incompatible coaching", () => {
  const invalidMobile = { ...validSubmission, fatherMobile: "1234567890" };
  assert.throws(() => handler.validateSubmission(invalidMobile), /valid 10-digit/);

  const missingMotherMobile = { ...validSubmission, motherMobile: "" };
  assert.throws(() => handler.validateSubmission(missingMotherMobile), /Mother's mobile number is required/);

  const invalidClass = { ...validSubmission, classSeeking: "PUC" };
  assert.throws(() => handler.validateSubmission(invalidClass), /Class is invalid/);

  const invalidCoaching = { ...validSubmission, stream: "Commerce – CEBA", coaching: ["JEE"] };
  assert.throws(() => handler.validateSubmission(invalidCoaching), /valid coaching options/);
});

test("escapes untrusted values in the email HTML", () => {
  const content = handler.emailContent({ "Student name": "<img src=x onerror=alert(1)>" });
  assert.match(content.html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(content.html, /<img src=x/);
});

test("rejects honeypot submissions without sending email", async () => {
  const body = { ...validSubmission, honeypot: "bot-filled" };
  const response = responseStub();
  await handler(request(body), response);
  assert.equal(response.statusCode, 400);
  assert.equal(response.payload.success, false);
});

test("reports SMTP delivery failures without a success response", async () => {
  const originalEnv = { ...process.env };
  process.env.SMTP_HOST = "smtp.example.test";
  process.env.SMTP_USER = "sender@example.test";
  process.env.SMTP_PASS = "test-password";
  const response = responseStub();

  try {
    await handler(request(validSubmission), response, {
      nodemailer: {
        createTransport() {
          return { async sendMail() { throw new Error("SMTP unavailable"); } };
        }
      }
    });
  } finally {
    for (const name of ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS"]) {
      if (originalEnv[name] === undefined) delete process.env[name];
      else process.env[name] = originalEnv[name];
    }
  }

  assert.equal(response.statusCode, 502);
  assert.equal(response.payload.success, false);
  assert.match(response.payload.message, /could not deliver/);
});
