<?php
/**
 * List Applicants with Dynamic Filtering (Intake, Class, Status, Search)
 * GET /applicants/list_applicants.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

try {
    $intakeId = !empty($_GET['intake_id']) ? (int)$_GET['intake_id'] : null;
    $classId  = !empty($_GET['class_id']) ? (int)$_GET['class_id'] : null;
    $status   = !empty($_GET['status']) ? trim($_GET['status']) : null;
    $search   = !empty($_GET['search']) ? trim($_GET['search']) : null;

    $where = ["1=1"];
    $params = [];

    if ($intakeId) {
        $where[] = "a.intake_id = :intake_id";
        $params[':intake_id'] = $intakeId;
    }

    if ($classId) {
        $where[] = "a.applied_class_id = :class_id";
        $params[':class_id'] = $classId;
    }

    if ($status && $status !== 'All') {
        $where[] = "a.application_status = :status";
        $params[':status'] = $status;
    }

    if ($search) {
        $where[] = "(a.application_no LIKE :search1 OR a.first_name LIKE :search2 OR a.last_name LIKE :search3 OR CONCAT(a.first_name, ' ', a.last_name) LIKE :search4)";
        $searchTerm = "%{$search}%";
        $params[':search1'] = $searchTerm;
        $params[':search2'] = $searchTerm;
        $params[':search3'] = $searchTerm;
        $params[':search4'] = $searchTerm;
    }

    $whereSql = implode(' AND ', $where);

    $sql = "
        SELECT 
            a.applicant_id,
            a.application_no,
            a.intake_id,
            a.applied_class_id,
            a.first_name,
            a.last_name,
            a.other_names,
            CONCAT(a.first_name, ' ', a.last_name, IF(a.other_names IS NOT NULL, CONCAT(' ', a.other_names), '')) AS full_name,
            a.date_of_birth,
            TIMESTAMPDIFF(YEAR, a.date_of_birth, CURDATE()) AS age_years,
            a.gender,
            a.previous_school,
            a.application_status,
            a.created_at,
            c.class_name,
            c.stream,
            c.school_level,
            CONCAT(c.class_name, IF(c.stream IS NOT NULL AND c.stream != '', CONCAT(' (', c.stream, ')'), '')) AS class_display,
            i.intake_name,
            -- Primary parent contact
            p.full_name AS parent_name,
            p.phone_primary AS parent_phone,
            p.email AS parent_email,
            p.relationship_type AS parent_relation,
            -- Latest assessment summary
            (
                SELECT ea.assessment_id
                FROM entrance_assessments ea
                WHERE ea.applicant_id = a.applicant_id
                ORDER BY ea.assessment_id DESC
                LIMIT 1
            ) AS latest_assessment_id,
            (
                SELECT ea.assessment_type
                FROM entrance_assessments ea
                WHERE ea.applicant_id = a.applicant_id
                ORDER BY ea.assessment_id DESC
                LIMIT 1
            ) AS latest_assessment_type,
            (
                SELECT ea.score_obtained
                FROM entrance_assessments ea
                WHERE ea.applicant_id = a.applicant_id
                ORDER BY ea.assessment_id DESC
                LIMIT 1
            ) AS latest_assessment_score,
            (
                SELECT ea.max_score
                FROM entrance_assessments ea
                WHERE ea.applicant_id = a.applicant_id
                ORDER BY ea.assessment_id DESC
                LIMIT 1
            ) AS latest_assessment_max_score,
            (
                SELECT ea.assessment_result
                FROM entrance_assessments ea
                WHERE ea.applicant_id = a.applicant_id
                ORDER BY ea.assessment_id DESC
                LIMIT 1
            ) AS latest_assessment_result,
            -- Latest offer summary
            (
                SELECT ao.offer_id
                FROM admission_offers ao
                WHERE ao.applicant_id = a.applicant_id
                ORDER BY ao.offer_id DESC
                LIMIT 1
            ) AS latest_offer_id,
            (
                SELECT ao.offer_letter_ref
                FROM admission_offers ao
                WHERE ao.applicant_id = a.applicant_id
                ORDER BY ao.offer_id DESC
                LIMIT 1
            ) AS latest_offer_ref,
            (
                SELECT ao.acceptance_status
                FROM admission_offers ao
                WHERE ao.applicant_id = a.applicant_id
                ORDER BY ao.offer_id DESC
                LIMIT 1
            ) AS latest_offer_status,
            (
                SELECT ao.expiry_date
                FROM admission_offers ao
                WHERE ao.applicant_id = a.applicant_id
                ORDER BY ao.offer_id DESC
                LIMIT 1
            ) AS latest_offer_expiry,
            -- Total payments recorded
            (
                SELECT IFNULL(SUM(ap.amount_paid), 0)
                FROM admission_payments ap
                WHERE ap.applicant_id = a.applicant_id AND ap.verification_status = 'Confirmed'
            ) AS total_paid_amount,
            -- Enrollment details if enrolled
            es.admission_no,
            es.enrollment_date
        FROM applicants a
        JOIN classes c ON a.applied_class_id = c.class_id
        JOIN intakes i ON a.intake_id = i.intake_id
        LEFT JOIN applicant_parents p ON p.applicant_id = a.applicant_id AND p.is_primary_contact = 1
        LEFT JOIN enrolled_students es ON es.applicant_id = a.applicant_id
        WHERE {$whereSql}
        ORDER BY a.applicant_id DESC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $applicants = $stmt->fetchAll();

    // Assemble summary objects for the existing API response shape.
    foreach ($applicants as &$item) {
        $item['latest_assessment'] = $item['latest_assessment_id'] !== null ? [
            'assessment_id' => (int)$item['latest_assessment_id'],
            'assessment_type' => $item['latest_assessment_type'],
            'score_obtained' => $item['latest_assessment_score'],
            'max_score' => $item['latest_assessment_max_score'],
            'assessment_result' => $item['latest_assessment_result'],
        ] : null;
        $item['latest_offer'] = $item['latest_offer_id'] !== null ? [
            'offer_id' => (int)$item['latest_offer_id'],
            'offer_letter_ref' => $item['latest_offer_ref'],
            'acceptance_status' => $item['latest_offer_status'],
            'expiry_date' => $item['latest_offer_expiry'],
        ] : null;

        unset(
            $item['latest_assessment_id'],
            $item['latest_assessment_type'],
            $item['latest_assessment_score'],
            $item['latest_assessment_max_score'],
            $item['latest_assessment_result'],
            $item['latest_offer_id'],
            $item['latest_offer_ref'],
            $item['latest_offer_status'],
            $item['latest_offer_expiry']
        );
    }

    send_response(200, [
        'count'      => count($applicants),
        'applicants' => $applicants
    ], 'Applicants fetched successfully');

} catch (Exception $e) {
    send_error('Failed to list applicants: ' . $e->getMessage(), 500);
}
