<?php
/**
 * Request a time-limited password reset link
 * POST /auth/request_password_reset.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

$input = get_json_input();
$email = strtolower(trim($input['email'] ?? ''));

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 100) {
    send_error('Enter a valid email address.', 422);
}

$mailFrom = getenv('AEMS_MAIL_FROM');
if (!$mailFrom || !filter_var($mailFrom, FILTER_VALIDATE_EMAIL)) {
    error_log('Password reset unavailable: configure AEMS_MAIL_FROM and PHP mail delivery.');
    send_error('Password reset email is not configured on the server. Contact an administrator.', 503);
}

try {
    $stmt = $pdo->prepare('SELECT user_id, full_name, email FROM users WHERE email = :email LIMIT 1');
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch();

    $genericMessage = 'If that address matches an account, a password reset link will be sent.';
    if (!$user) {
        send_response(200, [], $genericMessage);
    }

    $publicApiRoot = getenv('AEMS_PUBLIC_API_URL');
    if (!$publicApiRoot) {
        $host = $_SERVER['HTTP_HOST'] ?? '';
        if ($host === '' || preg_match('/[\r\n]/', $host)) {
            throw new RuntimeException('Unable to determine the public API URL. Configure AEMS_PUBLIC_API_URL.');
        }
        $scheme = (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off')
            ? 'https'
            : 'http';
        $authDirectory = dirname(str_replace('\\', '/', $_SERVER['SCRIPT_NAME'] ?? '/aems_api/auth/request_password_reset.php'));
        $publicApiRoot = $scheme . '://' . $host . dirname($authDirectory);
    }
    $publicApiRoot = rtrim($publicApiRoot, '/');
    if (!filter_var($publicApiRoot, FILTER_VALIDATE_URL) || !preg_match('/^https?:\/\//i', $publicApiRoot)) {
        throw new RuntimeException('AEMS_PUBLIC_API_URL must be a valid http or https URL.');
    }

    $rawToken = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $rawToken);
    $resetUrl = $publicApiRoot . '/auth/reset_password.php?token=' . urlencode($rawToken);

    $pdo->beginTransaction();
    $deleteStmt = $pdo->prepare('DELETE FROM password_reset_tokens WHERE user_id = :user_id');
    $deleteStmt->execute([':user_id' => $user['user_id']]);

    $insertStmt = $pdo->prepare("
        INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
        VALUES (:user_id, :token_hash, DATE_ADD(NOW(), INTERVAL 1 HOUR))
    ");
    $insertStmt->execute([
        ':user_id' => $user['user_id'],
        ':token_hash' => $tokenHash,
    ]);

    $subject = 'Kingsway Academy password reset';
    $message = "Hello {$user['full_name']},\n\n";
    $message .= "Use the link below to reset your AEMS password. It expires in one hour and can only be used once.\n\n";
    $message .= $resetUrl . "\n\n";
    $message .= "If you did not request this, you can ignore this email.\n";
    $headers = "From: {$mailFrom}\r\nContent-Type: text/plain; charset=UTF-8";

    if (!mail($user['email'], $subject, $message, $headers)) {
        $pdo->rollBack();
        error_log('Password reset email delivery failed for user_id ' . (int)$user['user_id']);
        send_error('The password reset email could not be sent. Check the server mail configuration and try again.', 503);
    }

    $pdo->commit();
    send_response(200, [], $genericMessage);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Password reset request failed: ' . $e->getMessage());
    send_error('Unable to process the password reset request. Please try again later.', 500);
}
