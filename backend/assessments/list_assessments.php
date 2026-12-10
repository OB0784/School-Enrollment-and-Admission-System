<?php
/**
 * List Entrance Assessments
 * GET /assessments/list_assessments.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

try {
    $applicantId = !empty($_GET['applicant_id']) ? (int)$_GET['applicant_id'] : null;
    $result      = !empty($_GET['result']) ? trim($_GET['result']) : null;

    $where = ["1=1"];
    $params = [];

    if ($applicantId) {
        $where[] = "ea.applicant_id = :app_id";
        $params[':app_id'] = $applicantId;
    }
    if ($result && $result !== 'All') {
        $where[] = "ea.assessment_result = :res";
        $params[':res'] = $result;
    }

    $whereSql = implode(' AND ', $where);

    $sql = "
        SELECT 
            ea.assessment_id,
            ea.applicant_id,
            ea.assessment_date,
            ea.assessment_type,
            ea.score_obtained,
            ea.max_score,
            ROUND((ea.score_obtained / ea.max_score) * 100, 1) AS percentage,
            ea.examiner_name,
            ea.remarks,
            ea.assessment_result,
            ea.created_at,
            a.application_no,
            CONCAT(a.first_name, ' ', a.last_name) AS applicant_name,
            c.class_name,
            c.stream,
            CONCAT(c.class_name, IF(c.stream IS NOT NULL AND c.stream != '', CONCAT(' (', c.stream, ')'), '')) AS class_display
        FROM entrance_assessments ea
        JOIN applicants a ON ea.applicant_id = a.applicant_id
        JOIN classes c ON a.applied_class_id = c.class_id
        WHERE {$whereSql}
        ORDER BY ea.assessment_id DESC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $assessments = $stmt->fetchAll();

    send_response(200, [
        'count'       => count($assessments),
        'assessments' => $assessments
    ], 'Assessments retrieved successfully');

} catch (Exception $e) {
    send_error('Failed to list assessments: ' . $e->getMessage(), 500);
}
