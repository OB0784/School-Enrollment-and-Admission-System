<?php
/**
 * Server-side authentication and role authorization helpers.
 */

declare(strict_types=1);

function get_bearer_token(): ?string {
    $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/^Bearer\s+([^\s]+)$/i', $authorization, $matches)) {
        return trim($matches[1]);
    }

    $token = trim($_SERVER['HTTP_X_AUTH_TOKEN'] ?? '');
    return $token !== '' ? $token : null;
}

function require_authenticated_user(PDO $pdo): array {
    $token = get_bearer_token();
    if ($token === null) {
        send_error('Authentication is required.', 401);
    }

    $stmt = $pdo->prepare("
        SELECT u.user_id, u.full_name, u.username, u.email, u.role, u.is_active
        FROM auth_sessions s
        JOIN users u ON u.user_id = s.user_id
        WHERE s.token_hash = :token_hash
          AND s.revoked_at IS NULL
          AND s.expires_at > UTC_TIMESTAMP()
          AND u.is_active = 1
        LIMIT 1
    ");
    $stmt->execute([':token_hash' => hash('sha256', $token)]);
    $user = $stmt->fetch();

    if (!$user) {
        send_error('Your session is invalid or has expired. Please sign in again.', 401);
    }

    return $user;
}

function require_role(PDO $pdo, array $roles): array {
    $user = require_authenticated_user($pdo);
    if (!in_array($user['role'], $roles, true)) {
        send_error('You do not have permission to perform this action.', 403);
    }

    return $user;
}
