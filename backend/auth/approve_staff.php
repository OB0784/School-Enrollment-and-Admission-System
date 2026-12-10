<?php
/**
 * Approve or reject a pending staff account. Admin only.
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';
require_once __DIR__ . '/../config/auth.php';

$admin = require_role($pdo, ['Admin']);
$input = get_json_input();
$userId = (int)($input['user_id'] ?? 0);
$decision = trim((string)($input['decision'] ?? ''));
$role = trim((string)($input['role'] ?? 'Admissions Officer'));
$notes = trim((string)($input['notes'] ?? ''));
$allowedRoles = ['Admissions Officer', 'Headteacher', 'Bursar', 'Examiner'];

if ($userId <= 0) {
    send_error('A valid staff user ID is required.', 422, ['user_id' => 'Select a pending staff account.']);
}
if (!in_array($decision, ['Approved', 'Rejected'], true)) {
    send_error('Decision must be Approved or Rejected.', 422, ['decision' => 'Choose an approval decision.']);
}
if ($decision === 'Approved' && !in_array($role, $allowedRoles, true)) {
    send_error('Choose a valid staff role.', 422, ['role' => 'Select an approved staff role.']);
}
if (strlen($notes) > 255) {
    send_error('Notes must not exceed 255 characters.', 422, ['notes' => 'Use no more than 255 characters.']);
}

try {
    $pdo->beginTransaction();

    $stmt = $pdo->prepare("
        SELECT user_id, full_name, username, email, role, is_active
        FROM users
        WHERE user_id = :user_id
        FOR UPDATE
    ");
    $stmt->execute([':user_id' => $userId]);
    $target = $stmt->fetch();

    if (!$target) {
        $pdo->rollBack();
        send_error('Staff account not found.', 404);
    }
    if ((bool)$target['is_active']) {
        $pdo->rollBack();
        send_error('This staff account has already been activated.', 409);
    }

    $approvedRole = $decision === 'Approved' ? $role : $target['role'];
    $update = $pdo->prepare("
        UPDATE users
        SET role = :role, is_active = :is_active
        WHERE user_id = :user_id
    ");
    $update->execute([
        ':role' => $approvedRole,
        ':is_active' => $decision === 'Approved' ? 1 : 0,
        ':user_id' => $userId,
    ]);

    $approval = $pdo->prepare("
        INSERT INTO staff_approvals (
            user_id, approved_by_user_id, approved_role, previous_role, decision, decision_notes
        ) VALUES (
            :user_id, :admin_id, :approved_role, :previous_role, :decision, :notes
        )
    ");
    $approval->execute([
        ':user_id' => $userId,
        ':admin_id' => (int)$admin['user_id'],
        ':approved_role' => $approvedRole,
        ':previous_role' => $target['role'],
        ':decision' => $decision,
        ':notes' => $notes !== '' ? $notes : null,
    ]);

    log_audit($pdo, (int)$admin['user_id'], 'UPDATE', 'users', $userId, [
        'event' => $decision === 'Approved' ? 'STAFF_APPROVED' : 'STAFF_REJECTED',
        'role' => $approvedRole,
        'notes' => $notes,
    ]);

    $pdo->commit();
    send_response(200, [
        'user_id' => $userId,
        'decision' => $decision,
        'role' => $approvedRole,
    ], $decision === 'Approved'
        ? 'Staff account approved successfully.'
        : 'Staff registration rejected.');
} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Staff approval failed: ' . $e->getMessage());
    send_error('Unable to process the staff approval.', 500);
}
