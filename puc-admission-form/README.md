# Christ Public PU College – PUC Admission Enquiry Form

Responsive, framework-free HTML/CSS/JavaScript form with a PHP SMTP handler. The handler emails completed enquiries to `admissionchristpu@gmail.com`.

## Files

- `index.html` – admission form and all admission enquiry fields
- `college-logo.jpeg` – Christ Public PU College logo used in the page header
- `style.css` – responsive layout and form styling
- `script.js` – conditional fields, progress, validation, signature pad and asynchronous submission
- `submit.php` – CSRF-protected server-side validation and SMTP email delivery

## Requirements and deployment

1. Deploy this entire directory to a PHP-enabled web host (PHP 8.1+ recommended) with HTTPS enabled. The site must be served by the host; opening `index.html` from a local file will not submit enquiries.
2. Install PHPMailer in this directory using Composer:

   ```sh
   composer require phpmailer/phpmailer
   ```

   This creates `vendor/autoload.php`, which `submit.php` loads.
3. Configure these environment variables in the hosting control panel or PHP-FPM/Apache environment. Do not put SMTP credentials in `index.html`, `script.js`, or a publicly served configuration file.

   | Variable | Example / purpose |
   | --- | --- |
   | `SMTP_HOST` | SMTP server hostname supplied by the email provider |
   | `SMTP_PORT` | `587` for STARTTLS, or `465` for implicit TLS |
   | `SMTP_USERNAME` | SMTP account username |
   | `SMTP_PASSWORD` | SMTP password or provider-issued app password |
   | `SMTP_ENCRYPTION` | `tls` for port 587 or `ssl` for port 465 |
   | `MAIL_FROM` | Verified sender address on the configured SMTP account/domain |
   | `MAIL_FROM_NAME` | Sender label, for example `Christ Public PU College Admissions` |

   `submit.php` fixes the recipient to `admissionchristpu@gmail.com`. Configure SPF, DKIM and DMARC for the sender domain where available, and use an SMTP provider authorized by the college. The SMTP account is used only server-side.
4. Ensure the host allows outbound SMTP connections and serves the form and PHP endpoint from the same origin. Check server logs if the endpoint reports that email delivery is unavailable.
5. Test a successful enquiry, invalid field responses, a repeated submission, an optional signature attachment, and delivery to the admissions mailbox before publishing.

## Validation and privacy notes

- The browser and PHP endpoint validate required details, course and coaching choices, dates, email format, Indian mobile numbers, declaration, and conditional sibling fields. The server validation is authoritative.
- The form uses a session-bound CSRF token, a honeypot field, a brief per-session repeat-submission limit, and a disabled/loading submit state.
- The signature pad is optional. When provided, its PNG is sent as an email attachment; it is not saved by this endpoint.
- SMTP transports email but does not guarantee inbox placement. Monitor the sending provider's delivery logs and configure the sender domain correctly.
