<?php
/**
 * Record Entrance Assessment Score & Evaluation
 * POST /assessments/record_score.php
 */

declare(strict_types=1);

require_once __DIR__ . '/../config/cors.php';
require_once __DIR__ . '/../config/db_connect.php';

$input = get_json_input();

$applicantId     = !empty($input['applicant_id']) ? (int)$input['applicant_id'] : 0;
$assessmentDate  = !empty($input['assessment_date']) ? trim($input['assessment_date']) : date('Y-m-d');
$assessmentType  = trim($input['assessment_type'] ?? 'Written Exam');
$scoreObtained   = isset($input['score_obtained']) ? (float)$input['score_obtained'] : -1.0;
$maxScore        = !empty($input['max_score']) ? (float)$input['max_score'] : 100.00;
$examinerName    = trim($input['examiner_name'] ?? '');
$remarks         = trim($input['remarks'] ?? '');
$assessmentResult= trim($input['assessment_result'] ?? '');
$userId          = !empty($input['user_id']) ? (int)$input['user_id'] : null;

// Validation
$errors = [];
if ($applicantId <= 0) $errors['applicant_id'] = 'Valid applicant ID is required';
if (!in_array($assessmentType, ['Written Exam', 'Interview', 'Oral Test'])) {
    $errors['assessment_type'] = 'Assessment type must be Written Exam, Interview, or Oral Test';
}
if ($scoreObtained < 0 || $scoreObtained > $maxScore) {
    $errors['score_obtained'] = "Score obtained must be between 0 and {$maxScore}";
}
if (empty($examinerName)) {
    $errors['examiner_name'] = 'Examiner name is required';
}

// Auto-determine result if not specified or override
if (empty($assessmentResult)) {
    $pct = ($maxScore > 0) ? ($scoreObtained / $maxScore) * 100 : 0;
    if ($pct >= 50.0) {
        $assessmentResult = 'Passed';
    } elseif ($pct >= 40.0) {
        $assessmentResult = 'Borderline';
    } else {
        $assessmentResult = 'Failed';
    }
} elseif (!in_array($assessmentResult, ['Passed', 'Failed', 'Borderline'])) {
    $errors['assessment_result'] = 'Assessment result must be Passed, Failed, or Borderline';
}

if (!empty($errors)) {
    send_error('Validation failed', 422, $errors);
}

try {
    $pdo->beginTransaction();

    // Verify applicant
    $checkApp = $pdo->prepare("SELECT applicant_id, application_no, first_name, last_name, application_status FROM applicants WHERE applicant_id = :id");
    $checkApp->execute([':id' => $applicantId]);
    $applicant = $checkApp->fetch();

    if (!$applicant) {
        send_error('Applicant not found', 404);
    }

    // Insert into entrance_assessments
    $stmt = $pdo->prepare("
        INSERT INTO entrance_assessments (
            applicant_id,
            assessment_date,
            assessment_type,
            score_obtained,
            max_score,
            examiner_name,
            remarks,
            assessment_result
        ) VALUES (
            :applicant_id,
            :assessment_date,
            :assessment_type,
            :score_obtained,
            :max_score,
            :examiner_name,
            :remarks,
            :assessment_result
        )
    ");
    $stmt->execute([
        ':applicant_id'      => $applicantId,
        ':assessment_date'   => $assessmentDate,
        ':assessment_type'   => $assessmentType,
        ':score_obtained'    => $scoreObtained,
        ':max_score'         => $maxScore,
        ':examiner_name'     => $examinerName,
        ':remarks'           => !empty($remarks) ? $remarks : null,
        ':assessment_result' => $assessmentResult
    ]);

    $assessmentId = (int)$pdo->lastInsertId();

    // Optionally update applicant status based on result
    $autoStatus = null;
    if ($assessmentResult === 'Passed' && in_array($applicant['application_status'], ['Submitted', 'Under Review', 'Assessment Scheduled'])) {
        $autoStatus = 'Under Review'; // Ready for offer
    } elseif ($assessmentResult === 'Failed') {
        $autoStatus = 'Rejected';
    } elseif ($assessmentResult === 'Borderline') {
        $autoStatus = 'Waitlisted';
    }

    if ($autoStatus) {
        $upd = $pdo->prepare("UPDATE applicants SET application_status = :st WHERE applicant_id = :id");
        $upd->execute([':st' => $autoStatus, ':id' => $applicantId]);
    }

    // Log audit
    log_audit($pdo, $userId, 'INSERT', 'entrance_assessments', $assessmentId, [
        'applicant_id' => $applicantId,
        'type'         => $assessmentType,
        'score'        => "{$scoreObtained}/{$maxScore}",
        'result'       => $assessmentResult,
        'examiner'     => $examinerName
    ]);

    $pdo->commit();

    send_response(201, [
        'assessment_id'    => $assessmentId,
        'applicant_id'     => $applicantId,
        'assessment_type'  => $assessmentType,
        'score_obtained'   => $scoreObtained,
        'max_score'        => $maxScore,
        'percentage'       => round(($scoreObtained / $maxScore) * 100, 1),
        'assessment_result'=> $assessmentResult,
        'examiner_name'    => $examinerName,
        'updated_status'   => $autoStatus ?: $applicant['application_status']
    ], 'Assessment score recorded successfully');

} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    send_error('Failed to record assessment score: ' . $e->getMessage(), 500);
}
