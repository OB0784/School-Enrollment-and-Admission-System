<?php
/**
 * Role-Based User Authentication Endpoint
 * POST /auth/login.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

$input = get_json_input();
$username = trim($input['username'] ?? '');
$password = (string)($input['password'] ?? '');

if (empty($username) || empty($password)) {
    send_error('Username (or email) and password are required', 422);
}

try {
    $stmt = $pdo->prepare("
        SELECT user_id, full_name, username, email, password_hash, role, is_active 
        FROM users 
        WHERE (username = :username OR email = :email) 
        LIMIT 1
    ");
    $stmt->execute([
        ':username' => $username,
        ':email'    => $username
    ]);
    $user = $stmt->fetch();

    if (!$user) {
        send_error('Invalid username or password', 401);
    }

    if (!(bool)$user['is_active']) {
        send_error('Your account is pending administrator approval or has been deactivated. Please contact the administrator.', 403);
    }

    if (!password_verify($password, $user['password_hash'])) {
        send_error('Invalid username or password', 401);
    }

    $token = bin2hex(random_bytes(32));
    $expiresAt = (new DateTimeImmutable('+8 hours'))->format('Y-m-d H:i:s');
    $sessionStmt = $pdo->prepare("
        INSERT INTO auth_sessions (user_id, token_hash, expires_at)
        VALUES (:user_id, :token_hash, :expires_at)
    ");
    $sessionStmt->execute([
        ':user_id' => (int)$user['user_id'],
        ':token_hash' => hash('sha256', $token),
        ':expires_at' => $expiresAt,
    ]);

    // Log AUTH action
    log_audit($pdo, (int)$user['user_id'], 'AUTH', 'users', (int)$user['user_id'], [
        'event'     => 'LOGIN_SUCCESS',
        'ip'        => $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1',
        'user_agent'=> $_SERVER['HTTP_USER_AGENT'] ?? 'Mobile App'
    ]);

    // Don't send back password_hash
    unset($user['password_hash']);

    send_response(200, [
        'user'  => $user,
        'token' => $token
    ], 'Authentication successful');

} catch (Exception $e) {
    send_error('An error occurred during authentication: ' . $e->getMessage(), 500);
}
