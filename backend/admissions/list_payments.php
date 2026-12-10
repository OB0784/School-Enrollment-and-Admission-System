<?php
/**
 * List Admission Payments Endpoint
 * GET /admissions/list_payments.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

try {
    $applicantId = !empty($_GET['applicant_id']) ? (int)$_GET['applicant_id'] : null;
    $paymentType = !empty($_GET['payment_type']) ? trim($_GET['payment_type']) : null;
    $status      = !empty($_GET['status']) ? trim($_GET['status']) : null;

    $where = ["1=1"];
    $params = [];

    if ($applicantId) {
        $where[] = "ap.applicant_id = :app_id";
        $params[':app_id'] = $applicantId;
    }
    if ($paymentType && $paymentType !== 'All') {
        $where[] = "ap.payment_type = :ptype";
        $params[':ptype'] = $paymentType;
    }
    if ($status && $status !== 'All') {
        $where[] = "ap.verification_status = :status";
        $params[':status'] = $status;
    }

    $whereSql = implode(' AND ', $where);

    $sql = "
        SELECT 
            ap.payment_id,
            ap.applicant_id,
            ap.payment_type,
            ap.amount_paid,
            ap.payment_reference,
            ap.payment_method,
            ap.payment_date,
            ap.verification_status,
            ap.verified_by_user_id,
            u.full_name AS verified_by_name,
            a.application_no,
            CONCAT(a.first_name, ' ', a.last_name) AS applicant_name,
            c.class_name,
            c.stream,
            CONCAT(c.class_name, IF(c.stream IS NOT NULL AND c.stream != '', CONCAT(' (', c.stream, ')'), '')) AS class_display
        FROM admission_payments ap
        JOIN applicants a ON ap.applicant_id = a.applicant_id
        JOIN classes c ON a.applied_class_id = c.class_id
        LEFT JOIN users u ON ap.verified_by_user_id = u.user_id
        WHERE {$whereSql}
        ORDER BY ap.payment_id DESC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $payments = $stmt->fetchAll();

    // Sum total verified
    $totalConfirmed = 0;
    foreach ($payments as $p) {
        if ($p['verification_status'] === 'Confirmed') {
            $totalConfirmed += (float)$p['amount_paid'];
        }
    }

    send_response(200, [
        'count'          => count($payments),
        'total_confirmed'=> $totalConfirmed,
        'payments'       => $payments
    ], 'Payments retrieved successfully');

} catch (Exception $e) {
    send_error('Failed to list payments: ' . $e->getMessage(), 500);
}
