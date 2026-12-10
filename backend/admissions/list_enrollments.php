<?php
/**
 * List Enrolled Students Endpoint
 * GET /admissions/list_enrollments.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

try {
    $classId = !empty($_GET['class_id']) ? (int)$_GET['class_id'] : null;
    $status  = !empty($_GET['status']) ? trim($_GET['status']) : null;
    $search  = !empty($_GET['search']) ? trim($_GET['search']) : null;

    $where = ["1=1"];
    $params = [];

    if ($classId) {
        $where[] = "es.class_id = :class_id";
        $params[':class_id'] = $classId;
    }
    if ($status && $status !== 'All') {
        $where[] = "es.student_status = :status";
        $params[':status'] = $status;
    }
    if ($search) {
        $where[] = "(es.admission_no LIKE :s1 OR a.first_name LIKE :s2 OR a.last_name LIKE :s3 OR a.application_no LIKE :s4)";
        $term = "%{$search}%";
        $params[':s1'] = $term;
        $params[':s2'] = $term;
        $params[':s3'] = $term;
        $params[':s4'] = $term;
    }

    $whereSql = implode(' AND ', $where);

    $sql = "
        SELECT 
            es.enrollment_id,
            es.applicant_id,
            es.admission_no,
            es.class_id,
            es.enrollment_date,
            es.student_status,
            es.created_at,
            a.application_no,
            a.first_name,
            a.last_name,
            a.other_names,
            CONCAT(a.first_name, ' ', a.last_name) AS student_name,
            a.gender,
            a.date_of_birth,
            c.class_name,
            c.stream,
            c.school_level,
            CONCAT(c.class_name, IF(c.stream IS NOT NULL AND c.stream != '', CONCAT(' (', c.stream, ')'), '')) AS class_display,
            c.class_teacher,
            p.full_name AS primary_parent_name,
            p.phone_primary AS primary_parent_phone
        FROM enrolled_students es
        JOIN applicants a ON es.applicant_id = a.applicant_id
        JOIN classes c ON es.class_id = c.class_id
        LEFT JOIN applicant_parents p ON p.applicant_id = a.applicant_id AND p.is_primary_contact = 1
        WHERE {$whereSql}
        ORDER BY es.enrollment_id DESC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $enrollments = $stmt->fetchAll();

    send_response(200, [
        'count'       => count($enrollments),
        'enrollments' => $enrollments
    ], 'Enrolled students retrieved successfully');

} catch (Exception $e) {
    send_error('Failed to list enrolled students: ' . $e->getMessage(), 500);
}
