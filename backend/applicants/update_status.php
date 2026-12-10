<?php
/**
 * Update Applicant Status Endpoint
 * POST /applicants/update_status.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

$input = get_json_input();

$applicantId = !empty($input['applicant_id']) ? (int)$input['applicant_id'] : 0;
$newStatus   = trim($input['status'] ?? '');
$userId      = !empty($input['user_id']) ? (int)$input['user_id'] : null;
$remarks     = trim($input['remarks'] ?? '');

$allowedStatuses = [
    'Submitted',
    'Under Review',
    'Assessment Scheduled',
    'Offered',
    'Waitlisted',
    'Accepted',
    'Enrolled',
    'Rejected'
];

if ($applicantId <= 0) {
    send_error('Valid applicant_id is required', 422);
}

if (!in_array($newStatus, $allowedStatuses, true)) {
    send_error('Invalid status value. Allowed: ' . implode(', ', $allowedStatuses), 422);
}

try {
    $pdo->beginTransaction();

    // Check applicant exists
    $fetchStmt = $pdo->prepare("SELECT applicant_id, application_no, intake_id, applied_class_id, application_status FROM applicants WHERE applicant_id = :id");
    $fetchStmt->execute([':id' => $applicantId]);
    $applicant = $fetchStmt->fetch();

    if (!$applicant) {
        send_error('Applicant not found', 404);
    }

    $oldStatus = $applicant['application_status'];

    // Update status
    $updateStmt = $pdo->prepare("
        UPDATE applicants 
        SET application_status = :status, updated_at = CURRENT_TIMESTAMP 
        WHERE applicant_id = :id
    ");
    $updateStmt->execute([
        ':status' => $newStatus,
        ':id'     => $applicantId
    ]);

    // If transitioning to Waitlisted, register in waiting_list table if not already active
    if ($newStatus === 'Waitlisted') {
        $checkWaitlist = $pdo->prepare("SELECT waitlist_id FROM waiting_list WHERE applicant_id = :app_id AND status = 'Active'");
        $checkWaitlist->execute([':app_id' => $applicantId]);
        if (!$checkWaitlist->fetch()) {
            $rankStmt = $pdo->prepare("SELECT IFNULL(MAX(priority_rank), 0) + 1 FROM waiting_list WHERE intake_id = :intake AND class_id = :class");
            $rankStmt->execute([
                ':intake' => $applicant['intake_id'],
                ':class'  => $applicant['applied_class_id']
            ]);
            $nextRank = (int)$rankStmt->fetchColumn();

            $insertWaitlist = $pdo->prepare("
                INSERT INTO waiting_list (intake_id, class_id, applicant_id, priority_rank, notes, status)
                VALUES (:intake, :class, :applicant, :rank, :notes, 'Active')
            ");
            $insertWaitlist->execute([
                ':intake'    => $applicant['intake_id'],
                ':class'     => $applicant['applied_class_id'],
                ':applicant' => $applicantId,
                ':rank'      => $nextRank,
                ':notes'     => !empty($remarks) ? $remarks : 'Added to waiting list'
            ]);
        }
    }

    // Log audit
    log_audit($pdo, $userId, 'UPDATE', 'applicants', $applicantId, [
        'event'       => 'STATUS_TRANSITION',
        'from_status' => $oldStatus,
        'to_status'   => $newStatus,
        'remarks'     => $remarks
    ]);

    $pdo->commit();

    send_response(200, [
        'applicant_id' => $applicantId,
        'old_status'   => $oldStatus,
        'new_status'   => $newStatus
    ], "Applicant status updated to '{$newStatus}' successfully");

} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    send_error('Failed to update status: ' . $e->getMessage(), 500);
}
