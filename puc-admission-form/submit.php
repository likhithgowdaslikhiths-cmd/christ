<?php
declare(strict_types=1);

use PHPMailer\PHPMailer\Exception as MailException;
use PHPMailer\PHPMailer\PHPMailer;

const RECIPIENT_EMAIL = 'admissionchristpu@gmail.com';
const RATE_LIMIT_SECONDS = 30;
const MAX_SIGNATURE_BYTES = 524288;

function respond(int $status, array $payload): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function csrfToken(): string
{
    if (!isset($_SESSION['admission_csrf']) || !is_string($_SESSION['admission_csrf'])) {
        $_SESSION['admission_csrf'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['admission_csrf'];
}

function field(string $name, int $maxLength = 500, bool $multiline = false): string
{
    $value = $_POST[$name] ?? '';
    if (!is_string($value)) {
        return '';
    }

    $value = trim($value);
    $value = preg_replace($multiline ? '/[^\P{C}\r\n\t]/u' : '/[^\P{C}\t]/u', '', $value) ?? '';
    if (function_exists('mb_substr')) {
        return mb_substr($value, 0, $maxLength, 'UTF-8');
    }

    return substr($value, 0, $maxLength);
}

function isValidDate(string $value): bool
{
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    $errors = DateTimeImmutable::getLastErrors();

    return $date !== false
        && ($errors === false || ($errors['warning_count'] === 0 && $errors['error_count'] === 0))
        && $date->format('Y-m-d') === $value
        && $value <= (new DateTimeImmutable('today'))->format('Y-m-d');
}

function escapeHtml(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function configuredValue(string $name): string
{
    $value = getenv($name);
    return is_string($value) ? trim($value) : '';
}

function emailRows(array $values): string
{
    $html = '';
    foreach ($values as $label => $value) {
        if (is_array($value)) {
            $value = $value === [] ? 'Not selected' : implode(', ', $value);
        }
        $display = trim((string) $value);
        if ($display === '') {
            $display = '—';
        }
        $html .= '<tr><th style="text-align:left;padding:9px 12px;border-bottom:1px solid #e3e8ee;color:#34465c;width:36%;">'
            . escapeHtml((string) $label)
            . '</th><td style="padding:9px 12px;border-bottom:1px solid #e3e8ee;color:#263445;white-space:pre-wrap;">'
            . escapeHtml($display)
            . '</td></tr>';
    }

    return $html;
}

$isHttps = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== '' && $_SERVER['HTTPS'] !== 'off';
session_set_cookie_params([
    'httponly' => true,
    'secure' => $isHttps,
    'samesite' => 'Lax',
    'path' => '/',
]);
session_start();

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'GET') {
    respond(200, ['csrfToken' => csrfToken()]);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: GET, POST');
    respond(405, ['message' => 'This request method is not supported.']);
}

$token = $_POST['csrfToken'] ?? '';
if (!is_string($token) || $token === '' || !hash_equals(csrfToken(), $token)) {
    respond(403, [
        'message' => 'Your secure form session was refreshed. Please submit the form again.',
        'csrfToken' => csrfToken(),
    ]);
}

if (field('website', 200) !== '') {
    respond(400, ['message' => 'The enquiry could not be accepted. Please review the form and try again.']);
}

$scalarFields = [
    'studentName', 'gender', 'dob', 'email', 'classSeeking', 'stream', 'siblings',
    'siblingName', 'siblingClass', 'transport', 'language', 'fatherName', 'fatherEducation',
    'fatherProfession', 'fatherMobile',
    'fatherIncome', 'motherName', 'motherEducation', 'motherProfession', 'motherMobile',
    'motherIncome', 'guardianName', 'guardianEducation', 'guardianProfession', 'guardianMobile',
    'guardianIncome', 'address', 'source', 'referenceName', 'referenceMobile',
    'declarationDate', 'parentGuardianName', 'declaration', 'signature',
];
$inputShapeErrors = [];
foreach ($scalarFields as $name) {
    if (isset($_POST[$name]) && !is_string($_POST[$name])) {
        $inputShapeErrors[$name] = 'This field has an invalid value. Please review it and try again.';
    }
}
if ($inputShapeErrors !== []) {
    respond(422, ['message' => 'Please correct the highlighted fields and submit again.', 'errors' => $inputShapeErrors]);
}

$values = [
    'studentName' => field('studentName', 120),
    'gender' => field('gender', 20),
    'dob' => field('dob', 10),
    'email' => field('email', 254),
    'classSeeking' => field('classSeeking', 10),
    'stream' => field('stream', 80),
    'siblings' => field('siblings', 3),
    'siblingName' => field('siblingName', 120),
    'siblingClass' => field('siblingClass', 50),
    'transport' => field('transport', 3),
    'language' => field('language', 20),
    'fatherName' => field('fatherName', 120),
    'fatherEducation' => field('fatherEducation', 120),
    'fatherProfession' => field('fatherProfession', 160),
    'fatherMobile' => field('fatherMobile', 10),
    'fatherIncome' => field('fatherIncome', 40),
    'motherName' => field('motherName', 120),
    'motherEducation' => field('motherEducation', 120),
    'motherProfession' => field('motherProfession', 160),
    'motherMobile' => field('motherMobile', 10),
    'motherIncome' => field('motherIncome', 40),
    'guardianName' => field('guardianName', 120),
    'guardianEducation' => field('guardianEducation', 120),
    'guardianProfession' => field('guardianProfession', 160),
    'guardianMobile' => field('guardianMobile', 10),
    'guardianIncome' => field('guardianIncome', 40),
    'address' => field('address', 1000, true),
    'source' => field('source', 80),
    'referenceName' => field('referenceName', 120),
    'referenceMobile' => field('referenceMobile', 10),
    'declarationDate' => field('declarationDate', 10),
    'parentGuardianName' => field('parentGuardianName', 120),
];
$values['declaration'] = isset($_POST['declaration']) && $_POST['declaration'] === 'accepted';

$errors = [];
$requiredFields = [
    'studentName' => 'Enter the student name.',
    'gender' => 'Select a gender.',
    'dob' => 'Enter a valid date of birth that is not in the future.',
    'stream' => 'Select a preferred stream and course.',
    'siblings' => 'Select Yes or No for siblings.',
    'transport' => 'Select a transport preference.',
    'language' => 'Select a second language.',
    'fatherName' => 'Enter the father name.',
    'motherName' => 'Enter the mother name.',
    'fatherMobile' => 'Enter a 10-digit Indian mobile number.',
    'address' => 'Enter the residential address.',
    'parentGuardianName' => 'Enter the parent or guardian name.',
];
foreach ($requiredFields as $name => $message) {
    if ($values[$name] === '') {
        $errors[$name] = $message;
    }
}

if (!in_array($values['gender'], ['Male', 'Female'], true) && $values['gender'] !== '') {
    $errors['gender'] = 'Select one of the listed gender options.';
}
if ($values['dob'] !== '' && !isValidDate($values['dob'])) {
    $errors['dob'] = 'Enter a valid date of birth that is not in the future.';
}
if ($values['email'] !== '' && filter_var($values['email'], FILTER_VALIDATE_EMAIL) === false) {
    $errors['email'] = 'Enter a valid email address.';
}
$allowedStreams = [
    'Science – PCMB',
    'Science – PCMC',
    'Commerce – CEBA',
    'Commerce – SEBA',
];
if ($values['stream'] !== '' && !in_array($values['stream'], $allowedStreams, true)) {
    $errors['stream'] = 'Select a valid stream and course.';
}
if ($values['classSeeking'] !== 'PUC') {
    $errors['classSeeking'] = 'The requested class value is invalid. Refresh the page and try again.';
}
if (!in_array($values['siblings'], ['Yes', 'No'], true) && $values['siblings'] !== '') {
    $errors['siblings'] = 'Select Yes or No for siblings.';
}
if ($values['siblings'] === 'Yes') {
    if ($values['siblingName'] === '') {
        $errors['siblingName'] = 'Enter the sibling name.';
    }
    if ($values['siblingClass'] === '') {
        $errors['siblingClass'] = 'Enter the sibling class.';
    }
}
if (!in_array($values['transport'], ['Yes', 'No'], true) && $values['transport'] !== '') {
    $errors['transport'] = 'Select Yes or No for transport.';
}
if (!in_array($values['language'], ['Kannada', 'Sanskrit', 'Hindi'], true) && $values['language'] !== '') {
    $errors['language'] = 'Select a valid second language.';
}
foreach (['fatherMobile', 'motherMobile', 'guardianMobile', 'referenceMobile'] as $mobileField) {
    if ($values[$mobileField] !== '' && !preg_match('/^[6-9][0-9]{9}$/', $values[$mobileField])) {
        $errors[$mobileField] = 'Enter a valid 10-digit Indian mobile number starting with 6–9.';
    }
}
if (!isValidDate($values['declarationDate'])) {
    $errors['declarationDate'] = 'Enter a valid declaration date that is not in the future.';
}
if (!$values['declaration']) {
    $errors['declaration'] = 'Accept the declaration to continue.';
}

$coachingOptions = [
    'Science – PCMB' => ['JEE', 'NEET', 'KCET', 'NDA'],
    'Science – PCMC' => ['JEE', 'NEET', 'KCET', 'NDA'],
    'Commerce – CEBA' => ['CA', 'CS', 'CMA', 'NDA'],
    'Commerce – SEBA' => ['CA', 'CS', 'CMA', 'NDA'],
];
$submittedCoaching = $_POST['coaching'] ?? [];
if (!is_array($submittedCoaching)) {
    $errors['coaching'] = 'Select valid coaching options for the chosen stream.';
    $submittedCoaching = [];
}
$coaching = [];
foreach ($submittedCoaching as $item) {
    if (!is_string($item) || !in_array($item, $coachingOptions[$values['stream']] ?? [], true)) {
        $errors['coaching'] = 'Select valid coaching options for the chosen stream.';
        break;
    }
    $coaching[] = $item;
}
$coaching = array_values(array_unique($coaching));

$allowedSources = [
    '',
    'Friends / Relatives',
    'College Website',
    'Google Search',
    'Social Media',
    'Advertisement',
    'Existing Parent',
    'Other',
];
if (!in_array($values['source'], $allowedSources, true)) {
    $errors['source'] = 'Select a valid enquiry source.';
}

$signature = $_POST['signature'] ?? '';
$signatureBytes = null;
if (!is_string($signature)) {
    $errors['signature'] = 'The signature could not be processed. Please clear it and try again.';
} elseif ($signature !== '') {
    if (strlen($signature) > 750000 || !preg_match('/^data:image\/png;base64,([A-Za-z0-9+\/=]+)$/', $signature, $matches)) {
        $errors['signature'] = 'The signature image is invalid or too large. Please clear it and try again.';
    } else {
        $decoded = base64_decode($matches[1], true);
        if ($decoded === false || strlen($decoded) > MAX_SIGNATURE_BYTES || substr($decoded, 0, 8) !== "\x89PNG\r\n\x1a\n") {
            $errors['signature'] = 'The signature image is invalid or too large. Please clear it and try again.';
        } else {
            $signatureBytes = $decoded;
        }
    }
}

if ($errors !== []) {
    respond(422, ['message' => 'Please correct the highlighted fields and submit again.', 'errors' => $errors]);
}

if (isset($_SESSION['admission_last_submit']) && time() - (int) $_SESSION['admission_last_submit'] < RATE_LIMIT_SECONDS) {
    respond(429, ['message' => 'An enquiry was just submitted from this browser. Please wait a short time before submitting another.']);
}

$autoloadPath = __DIR__ . '/vendor/autoload.php';
if (!is_file($autoloadPath)) {
    error_log('PUC admission email delivery is not configured: PHPMailer is missing.');
    respond(503, ['message' => 'The enquiry service is temporarily unavailable. Please try again later or contact the college.']);
}
require_once $autoloadPath;

$smtpHost = configuredValue('SMTP_HOST');
$smtpUsername = configuredValue('SMTP_USERNAME');
$smtpPassword = configuredValue('SMTP_PASSWORD');
$fromAddress = configuredValue('MAIL_FROM');
$fromName = configuredValue('MAIL_FROM_NAME');
$smtpPort = configuredValue('SMTP_PORT');
$smtpEncryption = strtolower(configuredValue('SMTP_ENCRYPTION'));

if (
    $smtpHost === '' || $smtpUsername === '' || $smtpPassword === '' || $fromName === ''
    || !filter_var($fromAddress, FILTER_VALIDATE_EMAIL)
    || !ctype_digit($smtpPort) || (int) $smtpPort < 1 || (int) $smtpPort > 65535
    || !in_array($smtpEncryption, ['tls', 'ssl'], true)
) {
    error_log('PUC admission email delivery is not configured: missing or invalid SMTP environment settings.');
    respond(503, ['message' => 'The enquiry service is temporarily unavailable. Please try again later or contact the college.']);
}

$subject = 'New PUC Admission Enquiry – ' . $values['studentName'];
$emailValues = [
    'Name of the Student' => $values['studentName'],
    'Gender' => $values['gender'],
    'Date of Birth' => $values['dob'],
    'Email ID' => $values['email'],
    'Class to which admission is sought' => $values['classSeeking'],
    'Preferred Stream & Course' => $values['stream'],
    'Course Subjects' => match ($values['stream']) {
        'Science – PCMB' => 'Physics, Chemistry, Mathematics, Biology',
        'Science – PCMC' => 'Physics, Chemistry, Mathematics, Computer Science',
        'Commerce – CEBA', 'Commerce – SEBA' => 'Computer Science / Statistics, Economics, Business Studies, Accountancy',
        default => '—',
    },
    'Integrated Coaching Programme' => $coaching,
    'Siblings studying in this college?' => $values['siblings'],
    'Sibling Name' => $values['siblingName'],
    'Sibling Class' => $values['siblingClass'],
    'College Transport' => $values['transport'],
    'Second Language' => $values['language'],
    "Father's Name" => $values['fatherName'],
    "Father's Education Qualification" => $values['fatherEducation'],
    "Father's Profession & Designation" => $values['fatherProfession'],
    "Father's Mobile Number" => $values['fatherMobile'],
    "Father's Annual Income" => $values['fatherIncome'],
    "Mother's Name" => $values['motherName'],
    "Mother's Education Qualification" => $values['motherEducation'],
    "Mother's Profession & Designation" => $values['motherProfession'],
    "Mother's Mobile Number" => $values['motherMobile'],
    "Mother's Annual Income" => $values['motherIncome'],
    "Guardian's Name" => $values['guardianName'],
    "Guardian's Education Qualification" => $values['guardianEducation'],
    "Guardian's Profession & Designation" => $values['guardianProfession'],
    "Guardian's Mobile Number" => $values['guardianMobile'],
    "Guardian's Annual Income" => $values['guardianIncome'],
    'Residential Address' => $values['address'],
    'How they heard about the college' => $values['source'],
    'Reference Name' => $values['referenceName'],
    'Reference Mobile Number' => $values['referenceMobile'],
    'Declaration accepted' => 'Yes',
    'Declaration Date' => $values['declarationDate'],
    'Parent / Guardian Name' => $values['parentGuardianName'],
    'Parent / Guardian Signature' => $signatureBytes === null ? 'Not provided' : 'Attached as PNG',
];

$plainBody = "New PUC Admission Enquiry\nChrist Public PU College · Academic Year 2027–2028\n\n";
foreach ($emailValues as $label => $value) {
    if (is_array($value)) {
        $value = $value === [] ? 'Not selected' : implode(', ', $value);
    }
    $plainBody .= $label . ': ' . (trim((string) $value) !== '' ? trim((string) $value) : '—') . "\n";
}

try {
    $mailer = new PHPMailer(true);
    $mailer->isSMTP();
    $mailer->Host = $smtpHost;
    $mailer->SMTPAuth = true;
    $mailer->Username = $smtpUsername;
    $mailer->Password = $smtpPassword;
    $mailer->SMTPSecure = $smtpEncryption === 'ssl' ? PHPMailer::ENCRYPTION_SMTPS : PHPMailer::ENCRYPTION_STARTTLS;
    $mailer->Port = (int) $smtpPort;
    $mailer->CharSet = PHPMailer::CHARSET_UTF8;
    $mailer->Timeout = 15;
    $mailer->setFrom($fromAddress, $fromName);
    $mailer->addAddress(RECIPIENT_EMAIL, 'Christ Public PU College Admissions');
    if ($values['email'] !== '') {
        $mailer->addReplyTo($values['email'], $values['studentName']);
    }
    $mailer->isHTML(true);
    $mailer->Subject = $subject;
    $mailer->Body = '<!doctype html><html lang="en"><body style="margin:0;padding:24px;background:#f3f6f9;font-family:Arial,sans-serif;color:#263445;">'
        . '<div style="max-width:760px;margin:auto;background:#fff;border:1px solid #dce3eb;border-radius:10px;overflow:hidden;">'
        . '<div style="padding:20px 24px;background:#9e1b32;color:#fff;"><div style="font-size:11px;letter-spacing:1px;color:#f4c20d;">CHRIST PUBLIC PU COLLEGE</div>'
        . '<h1 style="margin:8px 0 0;font-size:20px;">New PUC Admission Enquiry</h1><p style="margin:5px 0 0;color:#d9e2ec;">Academic Year 2027–2028</p></div>'
        . '<table role="presentation" style="width:100%;border-collapse:collapse;font-size:13px;">'
        . emailRows($emailValues)
        . '</table><p style="padding:0 24px 12px;color:#647184;font-size:11px;">Submitted through the Christ Public PU College online admission enquiry form.</p></div></body></html>';
    $mailer->AltBody = $plainBody;
    if ($signatureBytes !== null) {
        $mailer->addStringAttachment($signatureBytes, 'parent-guardian-signature.png', PHPMailer::ENCODING_BASE64, 'image/png');
    }
    $mailer->send();
} catch (MailException $exception) {
    error_log('PUC admission email delivery failed: PHPMailer could not send the enquiry.');
    respond(502, ['message' => 'We could not deliver your enquiry just now. Your information is still on this page; please try again shortly.']);
} catch (Throwable $exception) {
    error_log('PUC admission email delivery failed: unexpected server error.');
    respond(500, ['message' => 'We could not deliver your enquiry just now. Your information is still on this page; please try again shortly.']);
}

$_SESSION['admission_last_submit'] = time();
$_SESSION['admission_csrf'] = bin2hex(random_bytes(32));
respond(200, [
    'message' => 'Thank you! Your PUC admission enquiry has been submitted successfully. Our admission team will contact you shortly.',
    'csrfToken' => $_SESSION['admission_csrf'],
]);
