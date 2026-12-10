<?php
/**
 * Admissions Dashboard KPIs and Analytics Endpoint
 * GET /dashboard/stats.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

try {
    // 1. Total applicants count
    $totalApplicants = (int)$pdo->query("SELECT COUNT(*) FROM applicants")->fetchColumn();

    // 2. Breakdown by status
    $statusStmt = $pdo->query("
        SELECT application_status, COUNT(*) AS total 
        FROM applicants 
        GROUP BY application_status
    ");
    $rawStatuses = $statusStmt->fetchAll();
    $statusCounts = [
        'Submitted'            => 0,
        'Under Review'         => 0,
        'Assessment Scheduled' => 0,
        'Offered'              => 0,
        'Waitlisted'           => 0,
        'Accepted'             => 0,
        'Enrolled'             => 0,
        'Rejected'             => 0,
    ];
    foreach ($rawStatuses as $s) {
        $statusCounts[$s['application_status']] = (int)$s['total'];
    }

    // 3. Enrolled students count
    $totalEnrolled = (int)$pdo->query("SELECT COUNT(*) FROM enrolled_students WHERE student_status = 'Active'")->fetchColumn();

    // 4. Total revenue collected (Confirmed payments)
    $revenueStmt = $pdo->query("SELECT IFNULL(SUM(amount_paid), 0) FROM admission_payments WHERE verification_status = 'Confirmed'");
    $totalRevenue = (float)$revenueStmt->fetchColumn();

    // 5. Total pending payments
    $pendingPaymentStmt = $pdo->query("SELECT COUNT(*) FROM admission_payments WHERE verification_status = 'Pending'");
    $pendingPaymentsCount = (int)$pendingPaymentStmt->fetchColumn();

    // 6. Active Intake info & Vacancies
    $activeIntakeStmt = $pdo->query("
        SELECT i.intake_id, i.intake_name, i.status, i.opening_date, i.closing_date, t.term_name, t.academic_year
        FROM intakes i
        JOIN terms t ON i.term_id = t.term_id
        WHERE i.status = 'Open'
        LIMIT 1
    ");
    $activeIntake = $activeIntakeStmt->fetch() ?: null;

    $vacTotals = [
        'total_vacancies'     => 0,
        'allocated_vacancies' => 0,
        'remaining_vacancies' => 0
    ];
    if ($activeIntake) {
        $vacSumStmt = $pdo->prepare("
            SELECT 
                IFNULL(SUM(total_vacancies), 0) AS total_vac,
                IFNULL(SUM(allocated_vacancies), 0) AS alloc_vac
            FROM intake_vacancies 
            WHERE intake_id = :id
        ");
        $vacSumStmt->execute([':id' => $activeIntake['intake_id']]);
        $vacSum = $vacSumStmt->fetch();
        $vacTotals['total_vacancies']     = (int)$vacSum['total_vac'];
        $vacTotals['allocated_vacancies'] = (int)$vacSum['alloc_vac'];
        $vacTotals['remaining_vacancies'] = max(0, $vacTotals['total_vacancies'] - $vacTotals['allocated_vacancies']);
    }

    // 7. Recent applicants (last 5)
    $recentStmt = $pdo->query("
        SELECT 
            a.applicant_id,
            a.application_no,
            CONCAT(a.first_name, ' ', a.last_name) AS full_name,
            a.application_status,
            a.created_at,
            c.class_name,
            c.stream,
            CONCAT(c.class_name, IF(c.stream IS NOT NULL AND c.stream != '', CONCAT(' (', c.stream, ')'), '')) AS class_display
        FROM applicants a
        JOIN classes c ON a.applied_class_id = c.class_id
        ORDER BY a.applicant_id DESC
        LIMIT 5
    ");
    $recentApplicants = $recentStmt->fetchAll();

    // 8. Recent Audit Logs (last 6)
    $auditStmt = $pdo->query("
        SELECT 
            al.log_id,
            al.action_type,
            al.table_affected,
            al.record_id,
            al.details_json,
            al.created_at,
            u.full_name AS user_name,
            u.role AS user_role
        FROM audit_log al
        LEFT JOIN users u ON al.user_id = u.user_id
        ORDER BY al.log_id DESC
        LIMIT 6
    ");
    $recentActivity = $auditStmt->fetchAll();
    foreach ($recentActivity as &$act) {
        $act['details'] = !empty($act['details_json']) ? json_decode($act['details_json'], true) : [];
        unset($act['details_json']);
    }

    send_response(200, [
        'total_applicants'      => $totalApplicants,
        'status_counts'         => $statusCounts,
        'total_enrolled'        => $totalEnrolled,
        'total_revenue'         => $totalRevenue,
        'pending_payments_count'=> $pendingPaymentsCount,
        'active_intake'         => $activeIntake,
        'vacancies'             => $vacTotals,
        'recent_applicants'     => $recentApplicants,
        'recent_activity'       => $recentActivity
    ], 'Dashboard stats retrieved successfully');

} catch (Exception $e) {
    send_error('Failed to get dashboard statistics: ' . $e->getMessage(), 500);
}
