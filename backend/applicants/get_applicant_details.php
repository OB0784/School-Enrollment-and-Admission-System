<?php
/**
 * Get Comprehensive Applicant Profile & Lifecycle Details
 * GET /applicants/get_applicant_details.php?applicant_id=X
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

$applicantId = !empty($_GET['applicant_id']) ? (int)$_GET['applicant_id'] : 0;
if ($applicantId <= 0) {
    send_error('Valid applicant_id parameter is required', 422);
}

try {
    // 1. Core applicant details with joined class & intake
    $stmt = $pdo->prepare("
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
            a.updated_at,
            c.class_name,
            c.stream,
            c.school_level,
            c.class_teacher,
            c.capacity AS class_capacity,
            CONCAT(c.class_name, IF(c.stream IS NOT NULL AND c.stream != '', CONCAT(' (', c.stream, ')'), '')) AS class_display,
            i.intake_name,
            i.status AS intake_status,
            t.academic_year,
            t.term_name
        FROM applicants a
        JOIN classes c ON a.applied_class_id = c.class_id
        JOIN intakes i ON a.intake_id = i.intake_id
        JOIN terms t ON i.term_id = t.term_id
        WHERE a.applicant_id = :id
    ");
    $stmt->execute([':id' => $applicantId]);
    $applicant = $stmt->fetch();

    if (!$applicant) {
        send_error('Applicant not found', 404);
    }

    // 2. Parents / Guardians
    $parentStmt = $pdo->prepare("
        SELECT 
            parent_id,
            relationship_type,
            full_name,
            phone_primary,
            phone_secondary,
            email,
            occupation,
            residential_address,
            is_primary_contact,
            created_at
        FROM applicant_parents
        WHERE applicant_id = :id
        ORDER BY is_primary_contact DESC, parent_id ASC
    ");
    $parentStmt->execute([':id' => $applicantId]);
    $parents = $parentStmt->fetchAll();

    // 3. Documents
    $docStmt = $pdo->prepare("
        SELECT 
            document_id,
            document_type,
            file_path,
            verification_status,
            uploaded_at
        FROM application_documents
        WHERE applicant_id = :id
        ORDER BY document_id ASC
    ");
    $docStmt->execute([':id' => $applicantId]);
    $documents = $docStmt->fetchAll();

    // 4. Entrance Assessments
    $assessStmt = $pdo->prepare("
        SELECT 
            assessment_id,
            assessment_date,
            assessment_type,
            score_obtained,
            max_score,
            ROUND((score_obtained / max_score) * 100, 1) AS percentage,
            examiner_name,
            remarks,
            assessment_result,
            created_at
        FROM entrance_assessments
        WHERE applicant_id = :id
        ORDER BY assessment_id DESC
    ");
    $assessStmt->execute([':id' => $applicantId]);
    $assessments = $assessStmt->fetchAll();

    // 5. Admission Offers
    $offerStmt = $pdo->prepare("
        SELECT 
            ao.offer_id,
            ao.class_id,
            c.class_name AS offered_class_name,
            c.stream AS offered_stream,
            ao.offer_date,
            ao.expiry_date,
            ao.offer_letter_ref,
            ao.acceptance_status,
            ao.responded_at
        FROM admission_offers ao
        JOIN classes c ON ao.class_id = c.class_id
        WHERE ao.applicant_id = :id
        ORDER BY ao.offer_id DESC
    ");
    $offerStmt->execute([':id' => $applicantId]);
    $offers = $offerStmt->fetchAll();

    // 6. Admission Payments
    $paymentStmt = $pdo->prepare("
        SELECT 
            ap.payment_id,
            ap.payment_type,
            ap.amount_paid,
            ap.payment_reference,
            ap.payment_method,
            ap.payment_date,
            ap.verification_status,
            ap.verified_by_user_id,
            u.full_name AS verified_by_name
        FROM admission_payments ap
        LEFT JOIN users u ON ap.verified_by_user_id = u.user_id
        WHERE ap.applicant_id = :id
        ORDER BY ap.payment_id DESC
    ");
    $paymentStmt->execute([':id' => $applicantId]);
    $payments = $paymentStmt->fetchAll();

    // 7. Enrolled Student Record
    $enrollStmt = $pdo->prepare("
        SELECT 
            es.enrollment_id,
            es.admission_no,
            es.class_id,
            c.class_name AS enrolled_class_name,
            c.stream AS enrolled_stream,
            es.enrollment_date,
            es.student_status,
            es.created_at
        FROM enrolled_students es
        JOIN classes c ON es.class_id = c.class_id
        WHERE es.applicant_id = :id
        LIMIT 1
    ");
    $enrollStmt->execute([':id' => $applicantId]);
    $enrollment = $enrollStmt->fetch() ?: null;

    // 8. Waitlist info if applicable
    $waitlistStmt = $pdo->prepare("
        SELECT waitlist_id, priority_rank, notes, status, listed_at
        FROM waiting_list
        WHERE applicant_id = :id
        ORDER BY waitlist_id DESC
        LIMIT 1
    ");
    $waitlistStmt->execute([':id' => $applicantId]);
    $waitlist = $waitlistStmt->fetch() ?: null;

    send_response(200, [
        'applicant'   => $applicant,
        'parents'     => $parents,
        'documents'   => $documents,
        'assessments' => $assessments,
        'offers'      => $offers,
        'payments'    => $payments,
        'enrollment'  => $enrollment,
        'waitlist'    => $waitlist
    ], 'Applicant details retrieved successfully');

} catch (Exception $e) {
    send_error('Failed to get applicant details: ' . $e->getMessage(), 500);
}
