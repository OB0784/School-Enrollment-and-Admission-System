<?php
/**
 * Revoke the current authenticated session.
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../config/auth.php';

require_authenticated_user($pdo);
$token = get_bearer_token();

$stmt = $pdo->prepare("
    UPDATE auth_sessions
    SET revoked_at = UTC_TIMESTAMP()
    WHERE token_hash = :token_hash AND revoked_at IS NULL
");
$stmt->execute([':token_hash' => hash('sha256', (string)$token)]);

send_response(200, [], 'Signed out successfully.');
