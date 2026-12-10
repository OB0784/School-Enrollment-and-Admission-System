<?php
/**
 * Complete a password reset from the emailed link
 * GET /auth/reset_password.php?token=...
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

function render_reset_page(string $title, string $message, string $token = '', bool $showForm = false): void
{
    header('Content-Type: text/html; charset=UTF-8');
    header('Cache-Control: no-store, private');
    header('Referrer-Policy: no-referrer');
    header('X-Content-Type-Options: nosniff');
    $safeTitle = htmlspecialchars($title, ENT_QUOTES, 'UTF-8');
    $safeMessage = htmlspecialchars($message, ENT_QUOTES, 'UTF-8');
    $form = '';
    if ($showForm) {
        $safeToken = htmlspecialchars($token, ENT_QUOTES, 'UTF-8');
        $form = <<<HTML
<form method="post">
  <input type="hidden" name="token" value="{$safeToken}">
  <label for="password">New password</label>
  <input id="password" name="password" type="password" minlength="8" maxlength="72" required autocomplete="new-password">
  <label for="confirm_password">Confirm new password</label>
  <input id="confirm_password" name="confirm_password" type="password" minlength="8" maxlength="72" required autocomplete="new-password">
  <button type="submit">Reset password</button>
</form>
HTML;
    }
    echo <<<HTML
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{$safeTitle} - Kingsway Academy</title>
  <style>
    body{font-family:Arial,sans-serif;background:#0f172a;color:#0f172a;margin:0;padding:24px}
    main{box-sizing:border-box;max-width:440px;margin:8vh auto;background:#fff;border-radius:18px;padding:28px}
    h1{font-size:22px;margin-top:0}p{line-height:1.5;color:#475569}
    label{display:block;font-size:14px;font-weight:600;margin:16px 0 6px}
    input{box-sizing:border-box;width:100%;padding:12px;border:1px solid #cbd5e1;border-radius:8px;font-size:16px}
    button{width:100%;margin-top:20px;padding:13px;border:0;border-radius:8px;background:#2563eb;color:#fff;font-size:16px;font-weight:700}
  </style>
</head>
<body><main><h1>{$safeTitle}</h1><p>{$safeMessage}</p>{$form}</main></body>
</html>
HTML;
    exit;
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$input = $method === 'POST' ? get_json_input() : [];
$token = trim((string)($_GET['token'] ?? $input['token'] ?? ''));
if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
    render_reset_page('Invalid reset link', 'This password reset link is invalid or incomplete.');
}

$tokenHash = hash('sha256', $token);

if ($method === 'GET') {
    try {
        $stmt = $pdo->prepare("
            SELECT reset_id
            FROM password_reset_tokens
            WHERE token_hash = :token_hash AND used_at IS NULL AND expires_at > NOW()
            LIMIT 1
        ");
        $stmt->execute([':token_hash' => $tokenHash]);
        if (!$stmt->fetch()) {
            render_reset_page('Expired reset link', 'This link has expired or has already been used. Request a new password reset link.');
        }
        render_reset_page('Reset your password', 'Choose a new password with at least 8 characters.', $token, true);
    } catch (Throwable $e) {
        error_log('Password reset page failed: ' . $e->getMessage());
        render_reset_page('Reset unavailable', 'The reset service is unavailable. Contact an administrator.');
    }
}

if ($method !== 'POST') {
    http_response_code(405);
    header('Allow: GET, POST');
    render_reset_page('Method not allowed', 'Open the reset link from your email to continue.');
}

$password = $input['password'] ?? '';
$confirmPassword = $input['confirm_password'] ?? '';
if (!is_string($password) || strlen($password) < 8 || strlen($password) > 72) {
    render_reset_page('Choose a stronger password', 'Password must be between 8 and 72 characters.', $token, true);
}
if (!is_string($confirmPassword) || $password !== $confirmPassword) {
    render_reset_page('Passwords do not match', 'Enter the same new password in both fields.', $token, true);
}

try {
    $pdo->beginTransaction();
    $stmt = $pdo->prepare("
        SELECT user_id
        FROM password_reset_tokens
        WHERE token_hash = :token_hash AND used_at IS NULL AND expires_at > NOW()
        LIMIT 1
        FOR UPDATE
    ");
    $stmt->execute([':token_hash' => $tokenHash]);
    $reset = $stmt->fetch();

    if (!$reset) {
        $pdo->rollBack();
        render_reset_page('Expired reset link', 'This link has expired or has already been used. Request a new password reset link.');
    }

    $updateUser = $pdo->prepare('UPDATE users SET password_hash = :password_hash WHERE user_id = :user_id');
    $updateUser->execute([
        ':password_hash' => password_hash($password, PASSWORD_DEFAULT),
        ':user_id' => $reset['user_id'],
    ]);

    $markUsed = $pdo->prepare('UPDATE password_reset_tokens SET used_at = NOW() WHERE token_hash = :token_hash');
    $markUsed->execute([':token_hash' => $tokenHash]);
    $pdo->commit();

    render_reset_page('Password updated', 'Your password has been changed. Return to the AEMS app and sign in.');
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Password reset completion failed: ' . $e->getMessage());
    render_reset_page('Reset failed', 'Your password could not be changed. Please request a new reset link.');
}
