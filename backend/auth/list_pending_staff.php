<?php
/**
 * List inactive staff registration requests. Admin only.
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../config/auth.php';

require_role($pdo, ['Admin']);

try {
    $stmt = $pdo->query("
        SELECT user_id, full_name, username, email, role, created_at
        FROM users
        WHERE is_active = 0
        ORDER BY created_at ASC, user_id ASC
    ");
    $users = $stmt->fetchAll();

    send_response(200, [
        'count' => count($users),
        'users' => $users,
    ], 'Pending staff accounts fetched successfully');
} catch (PDOException $e) {
    error_log('Pending staff lookup failed: ' . $e->getMessage());
    send_error('Unable to retrieve pending staff accounts.', 500);
}
