<?php
/**
 * Atomic Finalize Student Enrollment Endpoint
 * POST /admissions/finalize_enrollment.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

$input = get_json_input();

$applicantId    = !empty($input['applicant_id']) ? (int)$input['applicant_id'] : 0;
$classId        = !empty($input['class_id']) ? (int)$input['class_id'] : 0;
$enrollmentDate = !empty($input['enrollment_date']) ? trim($input['enrollment_date']) : date('Y-m-d');
$customAdmNo    = trim($input['admission_no'] ?? '');
$userId         = !empty($input['user_id']) ? (int)$input['user_id'] : null;

if ($applicantId <= 0) {
    send_error('Valid applicant_id is required', 422);
}

try {
    $pdo->beginTransaction();

    // 1. Fetch applicant and verify state
    $appStmt = $pdo->prepare("
        SELECT 
            a.applicant_id,
            a.application_no,
            a.intake_id,
            a.applied_class_id,
            a.first_name,
            a.last_name,
            a.application_status,
            c.class_name,
            c.school_level
        FROM applicants a
        JOIN classes c ON a.applied_class_id = c.class_id
        WHERE a.applicant_id = :id
        FOR UPDATE
    ");
    $appStmt->execute([':id' => $applicantId]);
    $applicant = $appStmt->fetch();

    if (!$applicant) {
        send_error('Applicant not found', 404);
    }

    if ($applicant['application_status'] === 'Enrolled') {
        send_error('This applicant is already enrolled as an active student.', 409);
    }

    if ($applicant['application_status'] === 'Rejected') {
        send_error('Cannot enroll a rejected applicant. Please reconsider application status first.', 422);
    }

    // Determine target class (custom or applied class)
    $targetClassId = ($classId > 0) ? $classId : (int)$applicant['applied_class_id'];
    $intakeId = (int)$applicant['intake_id'];

    // 2. Check if already present in enrolled_students
    $checkEnrolled = $pdo->prepare("SELECT enrollment_id, admission_no FROM enrolled_students WHERE applicant_id = :id");
    $checkEnrolled->execute([':id' => $applicantId]);
    if ($existingEnr = $checkEnrolled->fetch()) {
        send_error("Applicant is already enrolled with admission number: " . $existingEnr['admission_no'], 409);
    }

    // 3. Check and update intake_vacancies atomically
    $vacStmt = $pdo->prepare("
        SELECT vacancy_id, total_vacancies, allocated_vacancies 
        FROM intake_vacancies 
        WHERE intake_id = :intake AND class_id = :class 
        FOR UPDATE
    ");
    $vacStmt->execute([
        ':intake' => $intakeId,
        ':class'  => $targetClassId
    ]);
    $vacancyRecord = $vacStmt->fetch();

    if ($vacancyRecord) {
        // Increment allocated_vacancies
        $updateVac = $pdo->prepare("
            UPDATE intake_vacancies 
            SET allocated_vacancies = allocated_vacancies + 1 
            WHERE vacancy_id = :vid
        ");
        $updateVac->execute([':vid' => $vacancyRecord['vacancy_id']]);
    } else {
        // If no pre-existing vacancy record for this specific class/intake pair, create one
        $insertVac = $pdo->prepare("
            INSERT INTO intake_vacancies (intake_id, class_id, total_vacancies, allocated_vacancies)
            VALUES (:intake, :class, 40, 1)
        ");
        $insertVac->execute([':intake' => $intakeId, ':class' => $targetClassId]);
    }

    // 4. Generate unique Admission Number: KAS/YYYY/XXXX
    $admissionNo = $customAdmNo;
    if (empty($admissionNo)) {
        $year = date('Y');
        // Count total enrollments in the current year to give sequential ID
        $seqStmt = $pdo->prepare("SELECT COUNT(*) FROM enrolled_students WHERE admission_no LIKE :yrPattern");
        $seqStmt->execute([':yrPattern' => "KAS/{$year}/%"]);
        $countThisYear = (int)$seqStmt->fetchColumn() + 1;

        $isUnique = false;
        while (!$isUnique) {
            $formattedSeq = str_pad((string)$countThisYear, 4, '0', STR_PAD_LEFT);
            $candidateAdmNo = "KAS/{$year}/{$formattedSeq}";
            $checkUnique = $pdo->prepare("SELECT COUNT(*) FROM enrolled_students WHERE admission_no = :adm_no");
            $checkUnique->execute([':adm_no' => $candidateAdmNo]);
            if ((int)$checkUnique->fetchColumn() === 0) {
                $admissionNo = $candidateAdmNo;
                $isUnique = true;
            } else {
                $countThisYear++;
            }
        }
    }

    // 5. Insert into enrolled_students
    $enrollStmt = $pdo->prepare("
        INSERT INTO enrolled_students (
            applicant_id,
            admission_no,
            class_id,
            enrollment_date,
            student_status
        ) VALUES (
            :applicant_id,
            :admission_no,
            :class_id,
            :enrollment_date,
            'Active'
        )
    ");
    $enrollStmt->execute([
        ':applicant_id'    => $applicantId,
        ':admission_no'    => $admissionNo,
        ':class_id'        => $targetClassId,
        ':enrollment_date' => $enrollmentDate
    ]);
    $enrollmentId = (int)$pdo->lastInsertId();

    // 6. Update applicant status to 'Enrolled'
    $updApp = $pdo->prepare("
        UPDATE applicants 
        SET application_status = 'Enrolled', updated_at = CURRENT_TIMESTAMP 
        WHERE applicant_id = :id
    ");
    $updApp->execute([':id' => $applicantId]);

    // 7. If applicant was in waiting list, resolve status
    $updWaitlist = $pdo->prepare("
        UPDATE waiting_list 
        SET status = 'Offered' 
        WHERE applicant_id = :id AND status = 'Active'
    ");
    $updWaitlist->execute([':id' => $applicantId]);

    // 8. If applicant has pending offer, mark Accepted
    $updOffer = $pdo->prepare("
        UPDATE admission_offers 
        SET acceptance_status = 'Accepted', responded_at = CURRENT_TIMESTAMP 
        WHERE applicant_id = :id AND acceptance_status = 'Pending'
    ");
    $updOffer->execute([':id' => $applicantId]);

    // 9. Log audit
    log_audit($pdo, $userId, 'INSERT', 'enrolled_students', $enrollmentId, [
        'applicant_id'    => $applicantId,
        'admission_no'    => $admissionNo,
        'class_id'        => $targetClassId,
        'enrollment_date' => $enrollmentDate,
        'action'          => 'ENROLLMENT_FINALIZED'
    ]);

    $pdo->commit();

    send_response(201, [
        'enrollment_id'   => $enrollmentId,
        'applicant_id'    => $applicantId,
        'admission_no'    => $admissionNo,
        'class_id'        => $targetClassId,
        'enrollment_date' => $enrollmentDate,
        'student_status'  => 'Active',
        'student_name'    => "{$applicant['first_name']} {$applicant['last_name']}"
    ], "Enrollment finalized successfully! Official Admission No: {$admissionNo}");

} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    send_error('Failed to finalize enrollment: ' . $e->getMessage(), 500);
}
