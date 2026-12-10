<?php
/**
 * List Admission Offers Endpoint
 * GET /admissions/list_offers.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

try {
    $status = !empty($_GET['status']) ? trim($_GET['status']) : null;

    $where = ["1=1"];
    $params = [];

    if ($status && $status !== 'All') {
        $where[] = "ao.acceptance_status = :status";
        $params[':status'] = $status;
    }

    $whereSql = implode(' AND ', $where);

    $sql = "
        SELECT 
            ao.offer_id,
            ao.applicant_id,
            ao.class_id,
            ao.offer_date,
            ao.expiry_date,
            ao.offer_letter_ref,
            ao.acceptance_status,
            ao.responded_at,
            DATEDIFF(ao.expiry_date, CURDATE()) AS days_remaining,
            a.application_no,
            CONCAT(a.first_name, ' ', a.last_name) AS applicant_name,
            c.class_name,
            c.stream,
            CONCAT(c.class_name, IF(c.stream IS NOT NULL AND c.stream != '', CONCAT(' (', c.stream, ')'), '')) AS class_display,
            c.school_level
        FROM admission_offers ao
        JOIN applicants a ON ao.applicant_id = a.applicant_id
        JOIN classes c ON ao.class_id = c.class_id
        WHERE {$whereSql}
        ORDER BY ao.offer_id DESC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $offers = $stmt->fetchAll();

    send_response(200, [
        'count'  => count($offers),
        'offers' => $offers
    ], 'Admission offers retrieved successfully');

} catch (Exception $e) {
    send_error('Failed to list offers: ' . $e->getMessage(), 500);
}
