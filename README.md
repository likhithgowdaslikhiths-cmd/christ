# Christ Public PU College admission enquiry

The public form is in `index.html`. Email is sent by the Vercel serverless function at `api/submit.js`; SMTP credentials are kept in Vercel environment variables and are never exposed to the browser.

## Vercel email setup

1. Enable 2-Step Verification for the Gmail account used to send admissions mail, then create a Google App Password. Do not use the normal Gmail password; enter the app password without its displayed spaces.
2. In Vercel, open the project's **Settings → Environment Variables** and add:
   - `SMTP_HOST` = `smtp.gmail.com`
   - `SMTP_PORT` = `465`
   - `SMTP_USER` = the authenticated Gmail address
   - `SMTP_PASS` = the Google App Password
3. Apply the variables to the production environment and redeploy.

The form sends enquiries to `admissionchristpu@gmail.com`. It does not use FormSubmit and does not require that mailbox's FormSubmit activation link. `SMTP_USER` must be a Gmail account authorized to send via SMTP; the recipient does not need to be that account.

For local development, create a local `.env` file with the same variables (never commit it) and run with Vercel CLI using `vercel dev`.

## Verify

Run `npm install` once, then `npm test` to test server-side validation and email handling with a mocked SMTP transport. These tests do not send email.
