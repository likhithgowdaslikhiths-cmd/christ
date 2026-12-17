"use strict";

const RECIPIENT = "admissionchristpu@gmail.com";
const DECLARATION =
  "I hereby declare that the details furnished above are true and correct to the best of my knowledge and match the student's Aadhaar Card records.";
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_SIGNATURE_BYTES = 512 * 1024;
const CLASSES = ["1st PUC", "2nd PUC"];
const STREAMS = [
  "Science – PCMB",
  "Science – PCMC",
  "Commerce – CEBA",
  "Commerce – SEBA"
];
const COACHING = {
  "Science – PCMB": ["JEE", "NEET", "KCET", "NDA"],
  "Science – PCMC": ["JEE", "NEET", "KCET", "NDA"],
  "Commerce – CEBA": ["CA", "CS", "CMA", "NDA"],
  "Commerce – SEBA": ["CA", "CS", "CMA", "NDA"]
};

class RequestError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function cleanText(value, label, maxLength, required = false) {
  if (value === undefined || value === null) value = "";
  if (typeof value !== "string") throw new RequestError(`${label} is invalid.`);
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  if (required && !cleaned) throw new RequestError(`${label} is required.`);
  if (cleaned.length > maxLength) throw new RequestError(`${label} is too long.`);
  return cleaned;
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  const todayInIndia = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value <= todayInIndia;
}

function requireChoice(value, choices, label) {
  if (!choices.includes(value)) throw new RequestError(`${label} is invalid.`);
  return value;
}

function phone(value, label, required = false) {
  const cleaned = cleanText(value, label, 10, required);
  if (cleaned && !/^[6-9]\d{9}$/.test(cleaned)) {
    throw new RequestError(`${label} must be a valid 10-digit Indian mobile number.`);
  }
  return cleaned;
}

function validateSubmission(body, now = Date.now()) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new RequestError("The submitted form data is invalid.");
  }
  if (cleanText(body.honeypot, "Form data", 200)) {
    throw new RequestError("The submission could not be accepted.");
  }

  const startedAt = Number(body.formStartedAt);
  if (!Number.isSafeInteger(startedAt) || now - startedAt < 1000 || now - startedAt > 86400000) {
    throw new RequestError("Please refresh the form and submit again.");
  }

  const studentName = cleanText(body.studentName, "Student name", 120, true);
  const gender = requireChoice(cleanText(body.gender, "Gender", 20, true), ["Male", "Female"], "Gender");
  const dob = cleanText(body.dob, "Date of birth", 10, true);
  if (!validDate(dob)) throw new RequestError("Date of birth must be valid and not in the future.");

  const email = cleanText(body.email, "Email", 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new RequestError("Enter a valid email address.");
  }

  const classSeeking = requireChoice(cleanText(body.classSeeking, "Class", 20, true), CLASSES, "Class");
  const stream = requireChoice(cleanText(body.stream, "Stream", 40, true), STREAMS, "Stream");
  const coaching = body.coaching === undefined ? [] : body.coaching;
  if (!Array.isArray(coaching) || coaching.length > 4 ||
      coaching.some((item) => typeof item !== "string" || !COACHING[stream].includes(item))) {
    throw new RequestError("Select valid coaching options for the chosen stream.");
  }

  const siblings = requireChoice(cleanText(body.siblings, "Sibling preference", 3, true), ["Yes", "No"], "Sibling preference");
  const siblingName = siblings === "Yes" ? cleanText(body.siblingName, "Sibling name", 120, true) : "";
  const siblingClass = siblings === "Yes" ? cleanText(body.siblingClass, "Sibling class", 50, true) : "";
  const transport = requireChoice(cleanText(body.transport, "Transport preference", 3, true), ["Yes", "No"], "Transport preference");
  const language = requireChoice(cleanText(body.language, "Second language", 20, true), ["Kannada", "Sanskrit", "Hindi"], "Second language");

  const fatherName = cleanText(body.fatherName, "Father's name", 120, true);
  const fatherMobile = phone(body.fatherMobile, "Father's mobile number", true);
  const motherName = cleanText(body.motherName, "Mother's name", 120, true);
  const motherMobile = phone(body.motherMobile, "Mother's mobile number", true);
  const guardianMobile = phone(body.guardianMobile, "Guardian's mobile number");
  const address = cleanText(body.address, "Residential address", 1000, true);
  const declarationDate = cleanText(body.declarationDate, "Declaration date", 10, true);
  if (!validDate(declarationDate)) throw new RequestError("Declaration date must be valid and not in the future.");
  const parentGuardianName = cleanText(body.parentGuardianName, "Parent or guardian name", 120, true);
  if (body.declaration !== "accepted") throw new RequestError("Accept the declaration to submit the enquiry.");

  const fields = {
    "Name of the Student": studentName,
    "Gender": gender,
    "Date of Birth": dob,
    "Email ID": email,
    "Class to which admission is sought": classSeeking,
    "Preferred Stream & Course": stream,
    "Integrated Coaching Programme": coaching.length ? coaching.join(", ") : "None selected",
    "Siblings studying in this college?": siblings,
    "Sibling Name": siblingName,
    "Sibling Class": siblingClass,
    "Willing to avail college transport?": transport,
    "Second Language": language,
    "Father's Name": fatherName,
    "Father's Education Qualification": cleanText(body.fatherEducation, "Father's education", 120),
    "Father's Profession & Designation": cleanText(body.fatherProfession, "Father's profession", 160),
    "Father's Mobile Number": fatherMobile,
    "Father's Annual Income": cleanText(body.fatherIncome, "Father's annual income", 40),
    "Mother's Name": motherName,
    "Mother's Education Qualification": cleanText(body.motherEducation, "Mother's education", 120),
    "Mother's Profession & Designation": cleanText(body.motherProfession, "Mother's profession", 160),
    "Mother's Mobile Number": motherMobile,
    "Mother's Annual Income": cleanText(body.motherIncome, "Mother's annual income", 40),
    "Guardian's Name": cleanText(body.guardianName, "Guardian's name", 120),
    "Guardian's Education Qualification": cleanText(body.guardianEducation, "Guardian's education", 120),
    "Guardian's Profession & Designation": cleanText(body.guardianProfession, "Guardian's profession", 160),
    "Guardian's Mobile Number": guardianMobile,
    "Guardian's Annual Income": cleanText(body.guardianIncome, "Guardian's annual income", 40),
    "Residential Address": address,
    "Declaration": DECLARATION,
    "Declaration Accepted": "Yes",
    "Declaration Date": declarationDate,
    "Parent / Guardian Name": parentGuardianName
  };

  let signature = null;
  const signatureData = cleanText(body.signature, "Signature", 700000);
  if (signatureData) {
    const match = signatureData.match(/^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match) throw new RequestError("The signature image is invalid.");
    signature = Buffer.from(match[1], "base64");
    if (signature.length > MAX_SIGNATURE_BYTES || signature.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
      throw new RequestError("The signature image is invalid or too large.");
    }
  }

  return { studentName, email, fields, signature };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function emailContent(fields) {
  const rows = Object.entries(fields).map(([label, value]) => {
    const display = value ? String(value) : "Not provided";
    return {
      text: `${label}: ${display}`,
      html: `<tr><th align="left" style="padding:8px;border:1px solid #dce3eb;background:#f7f9fb">${escapeHtml(label)}</th><td style="padding:8px;border:1px solid #dce3eb">${escapeHtml(display).replace(/\r?\n/g, "<br>")}</td></tr>`
    };
  });
  return {
    text: rows.map((row) => row.text).join("\n"),
    html: `<div style="font-family:Arial,sans-serif;color:#1d2938"><h2 style="color:#9e1b32">New PUC Admission Enquiry</h2><table style="border-collapse:collapse;width:100%"><tbody>${rows.map((row) => row.html).join("")}</tbody></table></div>`
  };
}

function sendJson(res, status, payload) {
  return res.status(status).json(payload);
}

function getBody(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  const rawBody = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : req.body;
  if (typeof rawBody !== "string" || !rawBody) throw new RequestError("The submitted form data is empty.");
  try {
    return JSON.parse(rawBody);
  } catch {
    throw new RequestError("The submitted form data is invalid.");
  }
}

async function handler(req, res, dependencies = {}) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { success: false, message: "Only POST requests are accepted." });
  }

  const contentType = String(req.headers["content-type"] || "").toLowerCase();
  if (!contentType.startsWith("application/json")) {
    return sendJson(res, 415, { success: false, message: "The form request format is not supported." });
  }

  const declaredLength = Number(req.headers["content-length"] || 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return sendJson(res, 413, { success: false, message: "The submitted form is too large." });
  }

  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return sendJson(res, 403, { success: false, message: "The form request origin is not allowed." });
      }
    } catch {
      return sendJson(res, 403, { success: false, message: "The form request origin is not allowed." });
    }
  }

  try {
    const body = getBody(req);
    if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES) {
      return sendJson(res, 413, { success: false, message: "The submitted form is too large." });
    }
    const submission = validateSubmission(body);
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
      return sendJson(res, 503, { success: false, message: "Email delivery is not configured yet. Please try again later." });
    }

    const port = Number(SMTP_PORT || 465);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return sendJson(res, 503, { success: false, message: "Email delivery is not configured correctly." });
    }
    const nodemailer = dependencies.nodemailer || require("nodemailer");
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000
    });
    const content = emailContent(submission.fields);
    const mail = {
      from: { name: "Christ Public PU College Admissions", address: SMTP_USER },
      to: RECIPIENT,
      replyTo: submission.email || SMTP_USER,
      subject: `New PUC Admission Enquiry – ${submission.studentName}`,
      text: content.text,
      html: content.html
    };
    if (submission.signature) {
      mail.attachments = [{
        filename: "parent-guardian-signature.png",
        content: submission.signature,
        contentType: "image/png"
      }];
    }

    const result = await transporter.sendMail(mail);
    if (!Array.isArray(result.accepted) || result.accepted.length === 0) {
      throw new Error("SMTP server did not accept the recipient.");
    }
    return sendJson(res, 200, { success: true });
  } catch (error) {
    if (error instanceof RequestError) {
      return sendJson(res, error.statusCode, { success: false, message: error.message });
    }
    console.error("Admission enquiry email delivery failed:", error.code || "SMTP_ERROR", error.command || "");
    return sendJson(res, 502, {
      success: false,
      message: "We could not deliver your enquiry right now. Your information is still in the form; please try again shortly."
    });
  }
}

module.exports = handler;
module.exports.validateSubmission = validateSubmission;
module.exports.emailContent = emailContent;
